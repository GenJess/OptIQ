import { useState } from 'react';
import { UserPreferences, RiskTolerance } from '@/types/trading';
import { cn } from '@/lib/utils';
import { Settings, Shield, Zap, TrendingUp, GraduationCap, DollarSign, X, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TraiPreferencesPanelProps {
  preferences: UserPreferences;
  onUpdate: (updates: Partial<UserPreferences>) => void;
  onClose: () => void;
}

const RISK_OPTIONS: { value: RiskTolerance; label: string; description: string; icon: React.ElementType; color: string }[] = [
  { value: 'conservative', label: 'Conservative', description: 'Lower risk, defined-risk strategies, higher POP', icon: Shield, color: 'text-blue-400' },
  { value: 'moderate', label: 'Moderate', description: 'Balanced risk/reward, mix of strategies', icon: TrendingUp, color: 'text-primary' },
  { value: 'aggressive', label: 'Aggressive', description: 'Higher risk for higher reward, leveraged plays OK', icon: Zap, color: 'text-orange-400' },
];

const EXPERIENCE_OPTIONS = [
  { value: 'beginner' as const, label: 'Beginner', description: 'New to options trading' },
  { value: 'intermediate' as const, label: 'Intermediate', description: 'Familiar with basic strategies' },
  { value: 'advanced' as const, label: 'Advanced', description: 'Experienced with complex strategies' },
];

const TIMEFRAME_OPTIONS = [
  { value: 'short' as const, label: 'Short (0-7 DTE)', description: 'Day/swing trades' },
  { value: 'medium' as const, label: 'Medium (7-30 DTE)', description: 'Swing trades' },
  { value: 'long' as const, label: 'Long (30+ DTE)', description: 'Position trades' },
];

const STRATEGY_OPTIONS = [
  'long_call', 'long_put', 'covered_call', 'cash_secured_put',
  'debit_spread', 'credit_spread', 'iron_condor', 'straddle', 'strangle',
];

export const TraiPreferencesPanel = ({ preferences, onUpdate, onClose }: TraiPreferencesPanelProps) => {
  const [budgetInput, setBudgetInput] = useState(preferences.maxBudgetPerTrade?.toString() || '');
  const [expandedSection, setExpandedSection] = useState<string | null>('risk');

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const toggleStrategy = (strategy: string) => {
    const current = preferences.preferredStrategies || [];
    const updated = current.includes(strategy)
      ? current.filter(s => s !== strategy)
      : [...current, strategy];
    onUpdate({ preferredStrategies: updated });
  };

  const handleBudgetSave = () => {
    const val = parseFloat(budgetInput);
    onUpdate({ maxBudgetPerTrade: !isNaN(val) && val > 0 ? val : undefined });
  };

  return (
    <div className="rounded-xl border border-border/40 bg-card/80 overflow-hidden animate-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between p-3 border-b border-border/30 bg-gradient-to-r from-primary/5 to-transparent">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-primary" />
          <h3 className="font-semibold text-sm text-foreground">Trai Preferences</h3>
        </div>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="divide-y divide-border/20">
        {/* Risk Tolerance */}
        <div>
          <button
            onClick={() => toggleSection('risk')}
            className="w-full flex items-center justify-between p-3 hover:bg-secondary/20 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Shield className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground">Risk Tolerance</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/60 text-muted-foreground capitalize">{preferences.riskTolerance}</span>
            </div>
            {expandedSection === 'risk' ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {expandedSection === 'risk' && (
            <div className="px-3 pb-3 space-y-1.5">
              {RISK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onUpdate({ riskTolerance: opt.value })}
                  className={cn(
                    "w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-all text-left",
                    preferences.riskTolerance === opt.value
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/30 hover:border-primary/20 hover:bg-secondary/30"
                  )}
                >
                  <opt.icon className={cn("h-4 w-4 mt-0.5 shrink-0", opt.color)} />
                  <div>
                    <p className="text-xs font-medium text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Experience Level */}
        <div>
          <button
            onClick={() => toggleSection('experience')}
            className="w-full flex items-center justify-between p-3 hover:bg-secondary/20 transition-colors"
          >
            <div className="flex items-center gap-2">
              <GraduationCap className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground">Experience Level</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/60 text-muted-foreground capitalize">{preferences.experienceLevel}</span>
            </div>
            {expandedSection === 'experience' ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {expandedSection === 'experience' && (
            <div className="px-3 pb-3 space-y-1.5">
              {EXPERIENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onUpdate({ experienceLevel: opt.value })}
                  className={cn(
                    "w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-all text-left",
                    preferences.experienceLevel === opt.value
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/30 hover:border-primary/20 hover:bg-secondary/30"
                  )}
                >
                  <div>
                    <p className="text-xs font-medium text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Default Timeframe */}
        <div>
          <button
            onClick={() => toggleSection('timeframe')}
            className="w-full flex items-center justify-between p-3 hover:bg-secondary/20 transition-colors"
          >
            <div className="flex items-center gap-2">
              <TrendingUp className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground">Default Timeframe</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/60 text-muted-foreground capitalize">{preferences.defaultTimeframe}</span>
            </div>
            {expandedSection === 'timeframe' ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {expandedSection === 'timeframe' && (
            <div className="px-3 pb-3 space-y-1.5">
              {TIMEFRAME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onUpdate({ defaultTimeframe: opt.value })}
                  className={cn(
                    "w-full flex items-start gap-2.5 p-2.5 rounded-lg border transition-all text-left",
                    preferences.defaultTimeframe === opt.value
                      ? "border-primary/40 bg-primary/10"
                      : "border-border/30 hover:border-primary/20 hover:bg-secondary/30"
                  )}
                >
                  <div>
                    <p className="text-xs font-medium text-foreground">{opt.label}</p>
                    <p className="text-[10px] text-muted-foreground">{opt.description}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Max Budget */}
        <div>
          <button
            onClick={() => toggleSection('budget')}
            className="w-full flex items-center justify-between p-3 hover:bg-secondary/20 transition-colors"
          >
            <div className="flex items-center gap-2">
              <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground">Max Budget Per Trade</span>
              {preferences.maxBudgetPerTrade && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-success/20 text-success font-medium">${preferences.maxBudgetPerTrade}</span>
              )}
            </div>
            {expandedSection === 'budget' ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {expandedSection === 'budget' && (
            <div className="px-3 pb-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="number"
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="e.g., 500"
                    className="w-full bg-secondary/60 border border-border/40 rounded-lg pl-7 pr-3 py-2 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <Button size="sm" className="h-8 text-xs" onClick={handleBudgetSave}>Save</Button>
                {preferences.maxBudgetPerTrade && (
                  <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { onUpdate({ maxBudgetPerTrade: undefined }); setBudgetInput(''); }}>Clear</Button>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground mt-1.5">Trai will prioritize trades within this budget</p>
            </div>
          )}
        </div>

        {/* Preferred Strategies */}
        <div>
          <button
            onClick={() => toggleSection('strategies')}
            className="w-full flex items-center justify-between p-3 hover:bg-secondary/20 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Zap className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground">Preferred Strategies</span>
              {preferences.preferredStrategies.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/60 text-muted-foreground">{preferences.preferredStrategies.length} selected</span>
              )}
            </div>
            {expandedSection === 'strategies' ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
          </button>
          {expandedSection === 'strategies' && (
            <div className="px-3 pb-3 flex flex-wrap gap-1.5">
              {STRATEGY_OPTIONS.map((strategy) => (
                <button
                  key={strategy}
                  onClick={() => toggleStrategy(strategy)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-lg text-[10px] font-medium border transition-all",
                    preferences.preferredStrategies.includes(strategy)
                      ? "border-primary/40 bg-primary/10 text-primary"
                      : "border-border/30 text-muted-foreground hover:border-primary/20"
                  )}
                >
                  {strategy.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Educational Tips Toggle */}
        <div className="p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground">Educational Tips</span>
          </div>
          <button
            onClick={() => onUpdate({ showEducationalTips: !preferences.showEducationalTips })}
            className={cn(
              "relative w-9 h-5 rounded-full transition-colors",
              preferences.showEducationalTips ? "bg-primary" : "bg-secondary"
            )}
          >
            <div className={cn(
              "absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform",
              preferences.showEducationalTips ? "translate-x-4" : "translate-x-0.5"
            )} />
          </button>
        </div>
      </div>
    </div>
  );
};
