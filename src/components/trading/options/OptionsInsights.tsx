import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { OptionContract, PricePoint } from './OptionsView';
import { Zap, TrendingUp, TrendingDown, AlertTriangle, Sparkles, ArrowRight, Target, Shield, BarChart3, Minus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface OptionsInsightsProps {
  ticker: string;
  currentPrice: number;
  drawnPath: PricePoint[];
  selectedContract: OptionContract | null;
}

interface ScenarioResult {
  label: string;
  priceTarget: number;
  pnl: number;
  probability: number;
  icon: React.ElementType;
  color: 'success' | 'warning' | 'destructive';
}

export const OptionsInsights = ({ ticker, currentPrice, drawnPath, selectedContract }: OptionsInsightsProps) => {
  // Calculate insights based on drawn path
  const pathInsights = useMemo(() => {
    if (drawnPath.length < 5) return null;

    const startPrice = drawnPath[0]?.price || currentPrice;
    const endPrice = drawnPath[drawnPath.length - 1]?.price || currentPrice;
    const maxPrice = Math.max(...drawnPath.map(p => p.price));
    const minPrice = Math.min(...drawnPath.map(p => p.price));

    const priceChange = ((endPrice - startPrice) / startPrice) * 100;
    const volatility = ((maxPrice - minPrice) / startPrice) * 100;
    const isBullish = priceChange > 0;

    // Calculate expected P&L if contract is selected
    let expectedPnL = 0;
    if (selectedContract) {
      const intrinsicAtEnd = selectedContract.type === 'call'
        ? Math.max(0, endPrice - selectedContract.strike)
        : Math.max(0, selectedContract.strike - endPrice);
      const contractValueAtEnd = intrinsicAtEnd * 100;
      const costBasis = selectedContract.premium * 100;
      expectedPnL = contractValueAtEnd - costBasis;
    }

    return {
      priceChange,
      volatility,
      isBullish,
      endPrice,
      maxPrice,
      minPrice,
      expectedPnL
    };
  }, [drawnPath, currentPrice, selectedContract]);

  // Generate scenario analysis when a contract is selected
  const scenarios = useMemo((): ScenarioResult[] | null => {
    if (!selectedContract) return null;

    const strike = selectedContract.strike;
    const premium = selectedContract.premium;
    const isCall = selectedContract.type === 'call';

    // Bull case: 5% above current price
    const bullPrice = currentPrice * 1.05;
    const bullIntrinsic = isCall ? Math.max(0, bullPrice - strike) : Math.max(0, strike - bullPrice);
    const bullPnL = (bullIntrinsic - premium) * 100;

    // Base case: price stays flat
    const baseIntrinsic = isCall ? Math.max(0, currentPrice - strike) : Math.max(0, strike - currentPrice);
    const basePnL = (baseIntrinsic - premium) * 100;

    // Bear case: 5% below current price
    const bearPrice = currentPrice * 0.95;
    const bearIntrinsic = isCall ? Math.max(0, bearPrice - strike) : Math.max(0, strike - bearPrice);
    const bearPnL = (bearIntrinsic - premium) * 100;

    return [
      { label: 'Bull (+5%)', priceTarget: bullPrice, pnl: bullPnL, probability: 30, icon: TrendingUp, color: 'success' },
      { label: 'Base (Flat)', priceTarget: currentPrice, pnl: basePnL, probability: 45, icon: Minus, color: 'warning' },
      { label: 'Bear (-5%)', priceTarget: bearPrice, pnl: bearPnL, probability: 25, icon: TrendingDown, color: 'destructive' },
    ];
  }, [selectedContract, currentPrice]);

  // Contract quality assessment
  const contractAssessment = useMemo(() => {
    if (!selectedContract) return null;

    const assessment: { label: string; value: string; quality: 'good' | 'neutral' | 'bad' }[] = [];

    // Liquidity check
    if (selectedContract.openInterest > 5000) {
      assessment.push({ label: 'Liquidity', value: 'High', quality: 'good' });
    } else if (selectedContract.openInterest > 1000) {
      assessment.push({ label: 'Liquidity', value: 'Moderate', quality: 'neutral' });
    } else {
      assessment.push({ label: 'Liquidity', value: 'Low', quality: 'bad' });
    }

    // Spread check
    const spread = selectedContract.ask - selectedContract.bid;
    const spreadPct = (spread / selectedContract.ask) * 100;
    if (spreadPct < 10) {
      assessment.push({ label: 'Spread', value: `$${spread.toFixed(2)} (${spreadPct.toFixed(0)}%)`, quality: 'good' });
    } else if (spreadPct < 25) {
      assessment.push({ label: 'Spread', value: `$${spread.toFixed(2)} (${spreadPct.toFixed(0)}%)`, quality: 'neutral' });
    } else {
      assessment.push({ label: 'Spread', value: `$${spread.toFixed(2)} (${spreadPct.toFixed(0)}%)`, quality: 'bad' });
    }

    // DTE check
    if (selectedContract.daysToExpiry <= 3) {
      assessment.push({ label: 'Theta Risk', value: `${selectedContract.daysToExpiry} DTE`, quality: 'bad' });
    } else if (selectedContract.daysToExpiry <= 7) {
      assessment.push({ label: 'Theta Risk', value: `${selectedContract.daysToExpiry} DTE`, quality: 'neutral' });
    } else {
      assessment.push({ label: 'Theta Risk', value: `${selectedContract.daysToExpiry} DTE`, quality: 'good' });
    }

    // Moneyness
    const moneyness = selectedContract.type === 'call'
      ? ((currentPrice - selectedContract.strike) / currentPrice) * 100
      : ((selectedContract.strike - currentPrice) / currentPrice) * 100;

    if (moneyness > 0) {
      assessment.push({ label: 'Moneyness', value: `ITM (${moneyness.toFixed(1)}%)`, quality: 'good' });
    } else if (moneyness > -3) {
      assessment.push({ label: 'Moneyness', value: 'ATM', quality: 'neutral' });
    } else {
      assessment.push({ label: 'Moneyness', value: `OTM (${Math.abs(moneyness).toFixed(1)}%)`, quality: 'neutral' });
    }

    return assessment;
  }, [selectedContract, currentPrice]);

  // Breakeven calculation
  const breakeven = useMemo(() => {
    if (!selectedContract) return null;
    return selectedContract.type === 'call'
      ? selectedContract.strike + selectedContract.premium
      : selectedContract.strike - selectedContract.premium;
  }, [selectedContract]);

  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-border/40 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-foreground">TrAI Insights</h3>
        </div>
        <Badge variant="outline" className="bg-success/10 text-success border-success/30 text-xs">
          REAL-TIME
        </Badge>
      </div>

      <div className="p-4 space-y-4">
        {/* Main Insight */}
        <div className="p-4 rounded-xl bg-secondary/40 border border-border/30">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {pathInsights ? (
              <>
                Based on your trajectory, {ticker} is projected to reach{' '}
                <span className="font-bold text-foreground">${pathInsights.endPrice.toFixed(2)}</span>{' '}
                with{' '}
                <span className={cn(
                  "font-bold",
                  pathInsights.isBullish ? "text-success" : "text-destructive"
                )}>
                  {pathInsights.priceChange > 0 ? '+' : ''}{pathInsights.priceChange.toFixed(1)}%
                </span>{' '}
                change. Volatility index: {pathInsights.volatility.toFixed(1)}%.
              </>
            ) : (
              <>
                Draw a price trajectory on the chart to see projected P&L, or select a contract to view scenario analysis with probability estimates.
              </>
            )}
          </p>
        </div>

        {/* Contract Assessment */}
        {contractAssessment && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Shield className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold text-foreground">Contract Quality</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {contractAssessment.map((item, i) => (
                <div key={i} className={cn(
                  "flex items-center justify-between px-3 py-2 rounded-lg border text-xs",
                  item.quality === 'good' && "bg-success/5 border-success/20",
                  item.quality === 'neutral' && "bg-warning/5 border-warning/20",
                  item.quality === 'bad' && "bg-destructive/5 border-destructive/20",
                )}>
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className={cn(
                    "font-medium",
                    item.quality === 'good' && "text-success",
                    item.quality === 'neutral' && "text-warning",
                    item.quality === 'bad' && "text-destructive",
                  )}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Breakeven */}
        {breakeven && selectedContract && (
          <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-primary/5 border border-primary/20">
            <div className="flex items-center gap-2">
              <Target className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs text-muted-foreground">Breakeven</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-bold text-foreground">${breakeven.toFixed(2)}</span>
              <span className={cn(
                "text-[10px] ml-1.5",
                breakeven > currentPrice ? "text-destructive" : "text-success"
              )}>
                ({breakeven > currentPrice ? '+' : ''}{((breakeven - currentPrice) / currentPrice * 100).toFixed(1)}% from current)
              </span>
            </div>
          </div>
        )}

        {/* Scenario Analysis */}
        {scenarios && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-semibold text-foreground">Scenario Analysis</span>
            </div>
            <div className="rounded-xl border border-border/30 overflow-hidden divide-y divide-border/20">
              {scenarios.map((scenario, i) => (
                <div key={i} className={cn(
                  "flex items-center justify-between px-3 py-2.5",
                  scenario.color === 'success' && "bg-success/5",
                  scenario.color === 'warning' && "bg-warning/5",
                  scenario.color === 'destructive' && "bg-destructive/5",
                )}>
                  <div className="flex items-center gap-2">
                    <scenario.icon className={cn(
                      "h-3.5 w-3.5",
                      scenario.color === 'success' && "text-success",
                      scenario.color === 'warning' && "text-warning",
                      scenario.color === 'destructive' && "text-destructive",
                    )} />
                    <div>
                      <span className="text-xs font-medium text-foreground">{scenario.label}</span>
                      <span className="text-[10px] text-muted-foreground ml-1.5">${scenario.priceTarget.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={cn(
                      "text-xs font-bold font-mono",
                      scenario.pnl >= 0 ? "text-success" : "text-destructive"
                    )}>
                      {scenario.pnl >= 0 ? '+' : ''}${scenario.pnl.toFixed(0)}
                    </span>
                    <span className="text-[10px] text-muted-foreground ml-1">({scenario.probability}%)</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Expected P&L from drawn path */}
        {pathInsights && selectedContract && (
          <div className={cn(
            "p-4 rounded-xl border",
            pathInsights.expectedPnL >= 0
              ? "bg-success/10 border-success/30"
              : "bg-destructive/10 border-destructive/30"
          )}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">
                P&L at Trajectory End
              </span>
              <Zap className={cn(
                "h-4 w-4",
                pathInsights.expectedPnL >= 0 ? "text-success" : "text-destructive"
              )} />
            </div>
            <p className={cn(
              "text-2xl font-bold font-mono",
              pathInsights.expectedPnL >= 0 ? "text-success" : "text-destructive"
            )}>
              {pathInsights.expectedPnL >= 0 ? '+' : ''}${pathInsights.expectedPnL.toFixed(2)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Based on ${selectedContract.strike} {selectedContract.type.toUpperCase()} @ ${selectedContract.premium.toFixed(2)}
            </p>
          </div>
        )}

        {/* Max Profit / Max Loss */}
        {selectedContract && (
          <div className="grid grid-cols-2 gap-2">
            <div className="px-3 py-2.5 rounded-lg bg-success/5 border border-success/20 text-center">
              <p className="text-[10px] text-muted-foreground mb-0.5">Max Profit</p>
              <p className="text-sm font-bold font-mono text-success">
                {selectedContract.type === 'call' ? 'Unlimited' : `$${((selectedContract.strike - selectedContract.premium) * 100).toFixed(0)}`}
              </p>
            </div>
            <div className="px-3 py-2.5 rounded-lg bg-destructive/5 border border-destructive/20 text-center">
              <p className="text-[10px] text-muted-foreground mb-0.5">Max Loss</p>
              <p className="text-sm font-bold font-mono text-destructive">
                -${(selectedContract.premium * 100).toFixed(0)}
              </p>
            </div>
          </div>
        )}

        {/* Ask TrAI for deeper analysis */}
        <button className="flex items-center gap-2 text-primary text-sm hover:underline w-full justify-center py-2 rounded-lg hover:bg-primary/5 transition-colors">
          <Sparkles className="h-4 w-4" />
          <span>Ask TrAI for deeper analysis</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
