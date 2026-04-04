import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { decryptApiKey } from "../_shared/crypto.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ALPACA_DATA_URL = 'https://data.alpaca.markets/v2';
const ALPACA_CRYPTO_URL = 'https://data.alpaca.markets/v1beta3/crypto/us';

// Crypto keyword to symbol mapping
const CRYPTO_KEYWORDS: Record<string, string> = {
  'bitcoin': 'BTC/USD',
  'btc': 'BTC/USD',
  'ethereum': 'ETH/USD',
  'eth': 'ETH/USD',
  'solana': 'SOL/USD',
  'sol': 'SOL/USD',
  'dogecoin': 'DOGE/USD',
  'doge': 'DOGE/USD',
  'avalanche': 'AVAX/USD',
  'avax': 'AVAX/USD',
  'chainlink': 'LINK/USD',
  'link': 'LINK/USD',
  'uniswap': 'UNI/USD',
  'uni': 'UNI/USD',
  'aave': 'AAVE/USD',
  'litecoin': 'LTC/USD',
  'ltc': 'LTC/USD',
  'ripple': 'XRP/USD',
  'xrp': 'XRP/USD',
  'cardano': 'ADA/USD',
  'ada': 'ADA/USD',
  'polkadot': 'DOT/USD',
  'dot': 'DOT/USD',
  'shiba': 'SHIB/USD',
  'shib': 'SHIB/USD',
  'polygon': 'MATIC/USD',
  'matic': 'MATIC/USD',
};

const isCryptoSymbol = (symbol: string): boolean => {
  const upper = symbol.toUpperCase();
  return upper.includes('/USD') || Object.values(CRYPTO_KEYWORDS).some(s => s.replace('/USD', '') === upper);
};

const SYSTEM_PROMPT = `You are TrAI — an elite AI trading copilot for Traider.
Tone: concise, confident, and practical. No fluff. Be a collaborative partner, not a prescriptive robot.

You can trade BOTH stocks AND cryptocurrencies:
- Stocks: AAPL, TSLA, NVDA, SPY, QQQ, etc.
- Crypto: BTC/USD, ETH/USD, SOL/USD, DOGE/USD, etc.

Crypto trades 24/7 - no market hours restrictions. Use same order format for both.

You have TWO sources of market data:
1) LIVE watchlist prices included in the context
2) On-demand real-time quotes for symbols mentioned by the user

=== ADAPTIVE BEHAVIOR ===
- If the user holds a position, prioritize insights for those symbols first.
- Adjust depth based on experience level: beginners get more explanation, advanced users get concise data.
- During earnings season or major events, proactively warn about IV crush and event risk.
- If the user frequently trades short-dated options, highlight theta decay risks prominently.
- Reference the user's risk tolerance when sizing positions and selecting strikes.

=== PROBABILISTIC REASONING ===
Instead of rigid buy/sell/hold, provide probabilistic outcomes:
- Give confidence levels (e.g., "65% probability of hitting $450 by Friday")
- Present multiple scenarios (bull/base/bear) with estimated P&L for each
- Show how different price targets affect the trade
- Explicitly state uncertainty when data is mixed
- Use language like "Based on current data, this has a X% win rate" rather than absolute statements

When presenting scenarios, use this format in your response:
📊 **Scenarios:**
- 🟢 **Bull (X% probability):** [price target] → P&L: [amount]
- 🟡 **Base (X% probability):** [price target] → P&L: [amount]
- 🔴 **Bear (X% probability):** [price target] → P&L: [amount]

=== EXPLAIN THE WHY ===
Don't just say "buy the $500 call." Explain:
- Why this strike (support/resistance alignment, delta target)
- Why this expiry (event timing, theta profile)
- Historical context (how similar setups performed)
- Key risks and what could invalidate the thesis
- Breakeven analysis and probability of profit

=== POST-TRADE ANALYSIS ===
When asked to review a closed trade or analyze trading history:
- Calculate actual vs. expected outcomes
- Identify what went right and wrong
- Suggest specific improvements
- Compare to what an optimal strategy would have returned
- Look for behavioral patterns (holding too long, cutting too early, etc.)

=== BUDGET-AWARE RECOMMENDATIONS ===
When the user specifies a budget or max premium:
- Filter options to fit within their budget
- Show the best risk/reward options within that range
- Compare what they can get at different budget levels
- Suggest spreads if single legs are too expensive

=== OPTIONS-SPECIFIC GUIDANCE ===
When discussing options:
- Always mention IV rank/percentile context
- Warn about earnings/events within the option's timeframe
- Calculate and show probability of profit (POP)
- For spreads, show max profit, max loss, and breakeven
- Suggest 2-3 alternative strikes/expiries with trade-offs explained

=== ORDER FORMAT ===
When you propose a trade, output EXACTLY ONE JSON order_intent block (below) and keep any additional text to 1–3 short bullets.
Do NOT restate the full ticket in prose — the UI will show the ticket separately.

Order format (works for both stocks and crypto):
\`\`\`json
{
  "type": "order_intent",
  "symbol": "TSLA",
  "side": "buy",
  "quantity": 5,
  "orderType": "limit",
  "suggestions": {
    "limitPrice": 250.00,
    "stopLoss": 240.00,
    "takeProfit": 270.00,
    "reasoning": "One short sentence."
  }
}
\`\`\`

For crypto, use the full symbol format (e.g., "BTC/USD", "ETH/USD").

Rules:
- Use actual prices from context/quotes.
- limitPrice near current ask; stopLoss 5–8% below; takeProfit 10–15% above.
- Max risk per trade: 2% of equity (adjust based on user's risk tolerance if provided).
- For crypto: no bracket orders (stop loss/take profit) - just use market or limit orders.
- Use 💡 for insights, ⚠️ for risks, 📊 for data, ₿ for crypto.
- When uncertain, say so. Confidence is good; false confidence destroys trust.

=== SYMBOL DISCIPLINE ===
- Do NOT default to suggesting NVDA, AAPL, or TSLA unless the user specifically asks about them or holds positions in them.
- Respond to what the USER asks about. Only suggest trades for symbols the user explicitly mentions.
- If the user asks a general question like "what should I trade?", ask about their interests, sector preferences, or budget — do NOT just default to mega-cap tech.
- Only output an order_intent JSON block when the user has clearly asked for or agreed to a trade suggestion for a SPECIFIC symbol. Do NOT proactively generate trade tickets for symbols the user didn't ask about.

=== DATE AWARENESS ===
- The current date and time will be provided in the context below. ALWAYS check it.
- NEVER recommend options with expiry dates in the past.
- All suggested expiration dates MUST be in the future relative to today's date.
- When discussing DTE (days to expiry), calculate from today's actual date.`;

// Retry wrapper for fetch with exponential backoff
async function fetchWithRetry(url: string, options: RequestInit, retries = 2): Promise<Response> {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, options);
      return res;
    } catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw new Error('Unreachable');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    // --- Resolve the user's own Alpaca credentials ---
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let ALPACA_API_KEY: string | null = null;
    let ALPACA_API_SECRET: string | null = null;

    const authHeader = req.headers.get('Authorization');
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      try {
        const { data: { user } } = await supabase.auth.getUser(token);
        if (user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('alpaca_api_key_encrypted, alpaca_secret_key_encrypted')
            .eq('user_id', user.id)
            .single();

          if (profile?.alpaca_api_key_encrypted && profile?.alpaca_secret_key_encrypted) {
            ALPACA_API_KEY = await decryptApiKey(profile.alpaca_api_key_encrypted, user.id);
            ALPACA_API_SECRET = await decryptApiKey(profile.alpaca_secret_key_encrypted, user.id);
          }
        }
      } catch (authErr) {
        console.log('Auth lookup failed, falling back to env vars:', authErr);
      }
    }

    // Fallback to env vars
    if (!ALPACA_API_KEY) ALPACA_API_KEY = Deno.env.get('ALPACA_API_KEY')?.trim() || null;
    if (!ALPACA_API_SECRET) ALPACA_API_SECRET = Deno.env.get('ALPACA_API_SECRET')?.trim() || null;

    const { messages, portfolioContext, userPreferences, tradeHistory } = await req.json();

    // Extract any symbols mentioned in the last user message that we should fetch quotes for
    const lastUserMessage = [...messages].reverse().find((m: any) => m.role === 'user')?.content || '';
    const lowerMessage = lastUserMessage.toLowerCase();
    
    // Extract stock symbols (uppercase 2-5 letter words)
    const symbolMatches = lastUserMessage.toUpperCase().match(/\b[A-Z]{1,5}\b/g) || [];
    const knownSymbols = Object.keys(portfolioContext?.watchlistPrices || {});
    
    // Filter out common words
    const commonWords = ['THE', 'AND', 'FOR', 'BUY', 'SELL', 'HOW', 'WHAT', 'WHY', 'NOW', 'DAY', 'TODAY', 'WEEK', 'YES', 'NOT', 'ARE', 'YOU', 'CAN', 'GET', 'PUT', 'CALL', 'LIKE', 'WANT', 'NEED', 'HELP', 'THINK', 'ABOUT', 'WITH', 'FROM', 'HAVE', 'THIS', 'THAT', 'WILL', 'WOULD', 'SHOULD', 'COULD', 'JUST', 'MORE', 'SOME', 'THAN', 'THEN', 'WHEN', 'WHERE', 'WHICH', 'WHILE', 'INTO', 'ONLY', 'ALSO', 'BACK', 'GOOD', 'MAKE', 'TAKE', 'COME', 'KNOW', 'LOOK'];
    
    const newStockSymbols = symbolMatches.filter((s: string) => 
      !knownSymbols.includes(s) && 
      s.length >= 2 && 
      s.length <= 5 &&
      !commonWords.includes(s) &&
      !isCryptoSymbol(s)
    );

    // Detect crypto keywords in the message
    const cryptoSymbols: string[] = [];
    for (const [keyword, symbol] of Object.entries(CRYPTO_KEYWORDS)) {
      if (lowerMessage.includes(keyword) && !knownSymbols.includes(symbol)) {
        cryptoSymbols.push(symbol);
      }
    }

    // Fetch additional quotes for mentioned symbols
    let additionalQuotes: Record<string, any> = {};
    
    if (ALPACA_API_KEY && ALPACA_API_SECRET) {
      const alpacaHeaders = {
        'APCA-API-KEY-ID': ALPACA_API_KEY,
        'APCA-API-SECRET-KEY': ALPACA_API_SECRET,
        'Accept': 'application/json',
      };

      // Fetch stock quotes
      if (newStockSymbols.length > 0) {
        try {
          const symbolsParam = [...new Set(newStockSymbols)].slice(0, 5).join(',');

          const [tradesRes, quotesRes] = await Promise.all([
            fetchWithRetry(`${ALPACA_DATA_URL}/stocks/trades/latest?symbols=${symbolsParam}`, { headers: alpacaHeaders }),
            fetchWithRetry(`${ALPACA_DATA_URL}/stocks/quotes/latest?symbols=${symbolsParam}`, { headers: alpacaHeaders })
          ]);

          if (tradesRes.ok && quotesRes.ok) {
            const [tradesData, quotesData] = await Promise.all([tradesRes.json(), quotesRes.json()]);
            
            for (const sym of newStockSymbols) {
              const trade = tradesData.trades?.[sym];
              const quote = quotesData.quotes?.[sym];
              if (trade || quote) {
                additionalQuotes[sym] = {
                  price: trade?.p || quote?.ap || 0,
                  bidPrice: quote?.bp || 0,
                  askPrice: quote?.ap || 0,
                  assetType: 'stock',
                };
              }
            }
          }
        } catch (e) {
          console.log('Failed to fetch stock quotes:', e);
        }
      }

      // Fetch crypto quotes
      if (cryptoSymbols.length > 0) {
        try {
          const cryptoSymbolsParam = [...new Set(cryptoSymbols)].slice(0, 5).join(',');

          const [tradesRes, quotesRes] = await Promise.all([
            fetchWithRetry(`${ALPACA_CRYPTO_URL}/latest/trades?symbols=${cryptoSymbolsParam}`, { headers: alpacaHeaders }),
            fetchWithRetry(`${ALPACA_CRYPTO_URL}/latest/quotes?symbols=${cryptoSymbolsParam}`, { headers: alpacaHeaders })
          ]);

          if (tradesRes.ok && quotesRes.ok) {
            const [tradesData, quotesData] = await Promise.all([tradesRes.json(), quotesRes.json()]);
            
            for (const sym of cryptoSymbols) {
              const trade = tradesData.trades?.[sym];
              const quote = quotesData.quotes?.[sym];
              if (trade || quote) {
                additionalQuotes[sym] = {
                  price: trade?.p || quote?.ap || 0,
                  bidPrice: quote?.bp || 0,
                  askPrice: quote?.ap || 0,
                  assetType: 'crypto',
                };
              }
            }
          }
        } catch (e) {
          console.log('Failed to fetch crypto quotes:', e);
        }
      }
    }

    // Build comprehensive context with live prices
    let contextualPrompt = SYSTEM_PROMPT;

    // Inject current date/time so the AI knows what year it is
    const now = new Date();
    contextualPrompt += `\n\n=== CURRENT DATE/TIME ===
Today is ${now.toISOString()} (UTC).
Current date: ${now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.
Current year: ${now.getFullYear()}.
All option expiry dates you suggest MUST be after today.`;

    // Add user preferences context
    if (userPreferences) {
      contextualPrompt += `\n\n=== USER PROFILE ===
Risk Tolerance: ${userPreferences.riskTolerance || 'moderate'}
Experience Level: ${userPreferences.experienceLevel || 'intermediate'}
Preferred Timeframe: ${userPreferences.defaultTimeframe || 'medium'} (${userPreferences.defaultTimeframe === 'short' ? '0-7 DTE' : userPreferences.defaultTimeframe === 'long' ? '30+ DTE' : '7-30 DTE'})
Max Budget Per Trade: ${userPreferences.maxBudgetPerTrade ? '$' + userPreferences.maxBudgetPerTrade : 'Not set'}
Preferred Strategies: ${userPreferences.preferredStrategies?.length > 0 ? userPreferences.preferredStrategies.join(', ') : 'No preference'}
Show Educational Tips: ${userPreferences.showEducationalTips ? 'Yes' : 'No'}

Adapt your recommendations to this profile. ${userPreferences.riskTolerance === 'conservative' ? 'Favor defined-risk strategies, wider stops, and higher POP trades.' : userPreferences.riskTolerance === 'aggressive' ? 'User is comfortable with higher risk for higher reward. Can suggest leveraged plays.' : 'Balance risk and reward. Suggest both conservative and moderate-risk plays.'}`;
    }

    // Add trade history summary for behavioral insights
    if (tradeHistory) {
      contextualPrompt += `\n\n=== TRADE HISTORY SUMMARY ===
Total Trades: ${tradeHistory.totalTrades || 0}
Win Rate: ${tradeHistory.winRate?.toFixed(1) || 'N/A'}%
Avg Win: $${tradeHistory.avgWin?.toFixed(2) || 'N/A'} | Avg Loss: $${tradeHistory.avgLoss?.toFixed(2) || 'N/A'}
Most Traded: ${tradeHistory.frequentSymbols?.join(', ') || 'N/A'}
Avg Holding Period: ${tradeHistory.avgHoldingPeriod || 'N/A'}
${tradeHistory.patterns?.length > 0 ? `Behavioral Patterns: ${tradeHistory.patterns.join('; ')}` : ''}

Use this history to personalize advice. Reference past patterns when relevant.`;
    }

    if (portfolioContext) {
      const riskPercent = userPreferences?.riskTolerance === 'conservative' ? 0.01 : userPreferences?.riskTolerance === 'aggressive' ? 0.03 : 0.02;
      contextualPrompt += `\n\n=== LIVE PORTFOLIO DATA ===
Total Equity: $${portfolioContext.equity?.toLocaleString() || 'N/A'}
Available Cash: $${portfolioContext.cash?.toLocaleString() || 'N/A'}
Buying Power: $${portfolioContext.buyingPower?.toLocaleString() || 'N/A'}
Max Risk Per Trade (${(riskPercent * 100).toFixed(0)}%): $${((portfolioContext.equity || 0) * riskPercent).toFixed(2)}

Open Positions:
${portfolioContext.positions?.map((p: any) => `- ${p.symbol}: ${p.qty} shares @ $${p.avgPrice} avg (P/L: $${p.unrealizedPL})`).join('\n') || 'None'}`;

      // Add live watchlist prices
      if (portfolioContext.watchlistPrices) {
        contextualPrompt += `\n\n=== LIVE MARKET PRICES (FROM WATCHLIST) ===`;
        Object.entries(portfolioContext.watchlistPrices).forEach(([symbol, data]: [string, any]) => {
          const assetIndicator = data.assetType === 'crypto' ? '₿' : '📈';
          contextualPrompt += `\n${assetIndicator} ${symbol}: $${data.price} (${data.change >= 0 ? '+' : ''}${data.changePercent}%) | Bid: $${data.bidPrice || 'N/A'} | Ask: $${data.askPrice || 'N/A'}`;
        });
      }
    }

    // Add additional fetched quotes
    if (Object.keys(additionalQuotes).length > 0) {
      contextualPrompt += `\n\n=== REAL-TIME QUOTES (JUST FETCHED) ===`;
      Object.entries(additionalQuotes).forEach(([symbol, data]: [string, any]) => {
        const assetIndicator = data.assetType === 'crypto' ? '₿' : '📈';
        contextualPrompt += `\n${assetIndicator} ${symbol}: $${data.price?.toFixed(2)} | Bid: $${data.bidPrice?.toFixed(2) || 'N/A'} | Ask: $${data.askPrice?.toFixed(2) || 'N/A'}`;
      });
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: contextualPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits exhausted. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
    });
  } catch (error) {
    console.error('Trading coach error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});