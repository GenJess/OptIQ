# Traider

> **Options trading is broken for retail investors.** Complex interfaces, fragmented tools, and zero guidance. Traider fixes that — an AI-native trading platform where your copilot TrAI understands your portfolio, your risk tolerance, and your goals, then turns conversation into action.

---

## The Problem

Every retail trader hits the same walls:

- **Options are intimidating.** Strike prices, Greeks, expiration dates, multi-leg strategies — the learning curve is brutal. Most platforms throw you a spreadsheet and wish you luck.
- **Tools are fragmented.** You need one app for charting, another for options flow, a third for news, and a spreadsheet to track P&L. Nothing talks to each other.
- **No one helps you think.** Brokerages give you data. They don't help you understand what it means for *your* portfolio, *your* risk profile, *your* budget.

## The Solution

Traider is built around one idea: **your trading platform should think with you.**

### TrAI — Your AI Trading Copilot

TrAI isn't a chatbot bolted onto a dashboard. It's the core of the experience.

- **Context-aware**: TrAI sees your portfolio, positions, watchlist, and recent trades. It doesn't give generic advice — it gives *your* advice.
- **Conversational trading**: Say "show me bullish plays on AAPL under $500" and TrAI finds matching options, explains the risk/reward, and builds the trade ticket. Confirm with one click.
- **Risk-calibrated**: Set your risk tolerance, experience level, and budget. TrAI adapts its suggestions — conservative spreads for cautious traders, higher-conviction plays for experienced ones.
- **Date and market aware**: TrAI knows today's date, upcoming earnings, and macro context. No expired contracts, no stale recommendations.
- **Persistent memory**: Chat history persists across sessions. TrAI remembers what you discussed, what you traded, and what you're watching.

### Visual Options Trading

Options shouldn't require a finance degree to understand.

- **Intuitive P&L curves**: See exactly what you make or lose at every price point before you trade.
- **Greeks at a glance**: Delta, gamma, theta, vega — visualized, not just numbers in a table.
- **Budget-first filtering**: Start with "I have $300 to spend" and see only what you can afford.
- **Real options chain data**: Live from Alpaca Markets — real strikes, real premiums, real Greeks.

### The Full Platform

- **Dashboard**: Bento-grid overview with portfolio chart, positions, TrAI insights, market countdown, top movers, and pending orders — all from live data.
- **Watchlist**: Real-time quotes with one-tap access to trade tickets and options chains.
- **Portfolio**: Full position breakdown with P&L attribution and trade history.
- **The Floor**: Immersive market view with sector heatmaps, sentiment gauges, live indices, and AI market briefs.
- **History**: Complete activity log — trades, dividends, fees, options expiries — pulled from your brokerage account.

---

## How It Works

1. **Sign up** — free, instant, no credit card.
2. **Connect Alpaca** — paste your API keys (encrypted with AES-256 before storage). Paper or live trading.
3. **Talk to TrAI** — ask questions, get analysis, execute trades. TrAI requires explicit confirmation on every order.

---

## Architecture

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18 + TypeScript + Vite | SPA with instant HMR |
| **Styling** | Tailwind CSS + shadcn/ui | Dark-theme design system |
| **Backend** | Supabase | Auth, PostgreSQL, Edge Functions |
| **Brokerage** | Alpaca Markets API | Paper/live trading, real-time market data |
| **AI** | Gemini (via Lovable Gateway) | TrAI conversational engine with SSE streaming |
| **Security** | AES-GCM encryption + RLS | Keys encrypted at rest, row-level security on all tables |

### Key Design Decisions

- **Zero mock data**: Every number on screen comes from Alpaca's API. Portfolio values, positions, prices — all real.
- **Explicit order lifecycle**: Idea → Draft → Confirm → Submit → Status. No auto-trading, no surprise executions.
- **Edge functions as proxy**: API keys are decrypted server-side only. Keys never touch the client.
- **AI with guardrails**: TrAI suggests, you decide. Every trade requires explicit confirmation (with optional quick-trade mode for experienced users).

---

## Getting Started

```bash
npm install
npm run dev
```

**Requirements**: Node.js 18+ and an [Alpaca Markets](https://alpaca.markets) account (paper trading is free).

---

## Project Structure

```
src/
  components/
    layout/        # AppShell, Sidebar, TopBar, TrAI Assistant
    trading/       # Dashboard tiles, options, floor, widgets
    ui/            # shadcn/ui component library
  hooks/           # useAuth, useTradingState, custom hooks
  lib/             # Utilities, Alpaca helpers, encryption
  pages/           # Route-level pages (Landing, Auth, Profile, AssetDetail)
  types/           # TypeScript interfaces

supabase/
  functions/       # Edge functions (market-data, trading-coach, execute-trade)
```

---

## Security

- **AES-256-GCM** encryption for all API keys at rest
- **Row-Level Security** on every database table, scoped to `auth.uid()`
- **Edge function proxy** — external API calls never originate from the client
- **No client-side secrets** — all sensitive operations happen server-side

---

## Status

Traider is under active development. Current focus areas:

- Enhanced TrAI reasoning with probabilistic scenario analysis
- Post-trade review and performance attribution
- Advanced options strategies (spreads, iron condors)
- Real-time streaming quotes via WebSocket

---

*Traider is a trading platform for educational purposes. It is not a registered broker-dealer and does not provide investment advice. Always do your own research before making investment decisions.*
