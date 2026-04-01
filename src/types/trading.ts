export type AssetType = 'stock' | 'crypto';

export type RiskTolerance = 'conservative' | 'moderate' | 'aggressive';

export interface UserPreferences {
  riskTolerance: RiskTolerance;
  defaultTimeframe: 'short' | 'medium' | 'long'; // short = 0-7 DTE, medium = 7-30, long = 30+
  maxBudgetPerTrade?: number; // max premium/cost per trade
  preferredStrategies: string[]; // e.g., ['debit_spread', 'covered_call', 'long_call']
  experienceLevel: 'beginner' | 'intermediate' | 'advanced';
  showEducationalTips: boolean;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  riskTolerance: 'moderate',
  defaultTimeframe: 'medium',
  preferredStrategies: [],
  experienceLevel: 'intermediate',
  showEducationalTips: true,
};

export interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  bidPrice?: number;
  askPrice?: number;
  bidSize?: number;
  askSize?: number;
  assetType?: AssetType;
}

export interface Position {
  symbol: string;
  qty: number;
  avgPrice: number;
  currentPrice: number;
  marketValue: number;
  unrealizedPL: number;
  unrealizedPLPercent: number;
  costBasis?: number;
  side?: string;
}

export interface Order {
  id: string;
  symbol: string;
  qty: number;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  status: 'draft' | 'pending' | 'confirmed' | 'cancelled' | 'filled' | 'rejected';
  timestamp: Date;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  orderIntent?: OrderIntent;
  metadata?: MessageMetadata;
}

export interface MessageMetadata {
  confidence?: number; // 0-100 confidence in recommendation
  scenarios?: ScenarioOutcome[];
  tradeReview?: TradeReview;
}

export interface ScenarioOutcome {
  label: string; // e.g., "Bull Case", "Bear Case", "Base Case"
  probability: number; // 0-100
  priceTarget: number;
  pnl: number;
  description: string;
}

export interface TradeReview {
  symbol: string;
  entryPrice: number;
  exitPrice: number;
  pnl: number;
  pnlPercent: number;
  holdingPeriod: string;
  lessonsLearned: string[];
  rating: 'excellent' | 'good' | 'neutral' | 'poor';
}

export interface OrderIntent {
  symbol: string;
  qty: number;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  limitPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
}

export interface Portfolio {
  equity: number;
  cash: number;
  buyingPower: number;
  dayPL: number;
  dayPLPercent: number;
  totalPL: number;
  totalPLPercent: number;
}

export interface TradeHistorySummary {
  totalTrades: number;
  winRate: number;
  avgWin: number;
  avgLoss: number;
  bestTrade: { symbol: string; pnl: number };
  worstTrade: { symbol: string; pnl: number };
  frequentSymbols: string[];
  avgHoldingPeriod: string;
  patterns: string[]; // e.g., "Tends to hold winners too long"
}

export interface Activity {
  id: string;
  activity_type: string;
  transaction_time?: string;
  date?: string;
  created_at?: string;
  symbol?: string;
  side?: string;
  qty?: string;
  price?: string;
  net_amount?: string;
  description?: string;
  status?: string;
  activity_sub_type?: string;
  order_status?: string;
  type?: string;
  cum_qty?: string;
  leaves_qty?: string;
  order_id?: string;
  execution_id?: string;
  group_id?: string;
  cusip?: string;
  currency?: string;
}

export interface BarData {
  t: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface PerformanceAttribution {
  symbol: string;
  allocation: number;
  return: number;
  contribution: number;
  marketValue: number;
}
