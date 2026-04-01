import { useMemo } from 'react';
import { Stock, OrderIntent } from '@/types/trading';
import { PriceWidget } from './PriceWidget';
import { cn } from '@/lib/utils';
import { Lightbulb, AlertTriangle, CheckCircle2, TrendingUp, TrendingDown, Minus, BarChart3, Target, Shield } from 'lucide-react';

interface AIMessageRendererProps {
  content: string;
  watchlist: Stock[];
  onOrderDetected?: (order: OrderIntent) => void;
}

interface ParsedContent {
  type: 'text' | 'price' | 'order' | 'insight' | 'warning' | 'scenario_block' | 'confidence' | 'comparison_table';
  content: string;
  data?: any;
}

interface ScenarioParsed {
  icon: string;
  label: string;
  probability: string;
  detail: string;
  color: 'success' | 'warning' | 'destructive';
}

const parseScenarioLine = (line: string): ScenarioParsed | null => {
  // Match patterns like: - 🟢 **Bull (65% probability):** $450 → P&L: +$500
  const match = line.match(/[-•]\s*([🟢🟡🔴⬆️➡️⬇️])\s*\*?\*?\s*(Bull|Base|Bear|Bullish|Bearish|Neutral)\s*\(?([\d.]+%?\s*(?:probability|prob)?)\)?\s*:?\*?\*?\s*:?\s*(.*)/i);
  if (!match) return null;

  const [, icon, label, probability, detail] = match;
  const lowerLabel = label.toLowerCase();
  const color = lowerLabel.includes('bull') ? 'success' as const
    : lowerLabel.includes('bear') ? 'destructive' as const
    : 'warning' as const;

  return { icon, label, probability, detail: detail.trim(), color };
};

const parseComparisonRow = (line: string): string[] | null => {
  // Match markdown table rows: | col1 | col2 | col3 |
  const match = line.match(/^\|(.+)\|$/);
  if (!match) return null;
  return match[1].split('|').map(cell => cell.trim());
};

export const AIMessageRenderer = ({
  content,
  watchlist,
}: AIMessageRendererProps) => {
  const parsedContent = useMemo(() => {
    const parts: ParsedContent[] = [];

    // Strip JSON order intent (the actual trade ticket is rendered separately in the UI)
    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    let remainingContent = content;

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (parsed.type === 'order_intent') {
          parts.push({
            type: 'insight',
            content: `Trade ticket ready for ${parsed.side?.toUpperCase()} ${parsed.quantity} ${parsed.symbol}.`,
          });
          remainingContent = content.replace(jsonMatch[0], '').trim();
        }
      } catch {
        // Not valid JSON, ignore
      }
    }

    // Parse remaining content for special formatting
    const lines = remainingContent.split('\n');
    let currentBlock: string[] = [];
    let inScenarioBlock = false;
    let scenarios: ScenarioParsed[] = [];
    let inTable = false;
    let tableRows: string[][] = [];

    const flushBlock = () => {
      if (currentBlock.length > 0) {
        const text = currentBlock.join('\n').trim();
        if (text) {
          // Check for stock mentions and add price widgets
          const symbolPattern = /\b(SPY|QQQ|TSLA|NVDA|AAPL|MSFT|AMZN|GOOGL|META|AMD|PLUG)\b/gi;
          const mentions = text.match(symbolPattern);

          if (mentions && mentions.length > 0) {
            parts.push({ type: 'text', content: text });

            const uniqueSymbols = [...new Set(mentions.map(m => m.toUpperCase()))];
            uniqueSymbols.forEach(symbol => {
              const stock = watchlist.find(s => s.symbol === symbol);
              if (stock && stock.price > 0) {
                parts.push({ type: 'price', content: '', data: { stock } });
              }
            });
          } else {
            parts.push({ type: 'text', content: text });
          }
        }
        currentBlock = [];
      }
    };

    const flushScenarios = () => {
      if (scenarios.length > 0) {
        parts.push({ type: 'scenario_block', content: '', data: { scenarios } });
        scenarios = [];
        inScenarioBlock = false;
      }
    };

    const flushTable = () => {
      if (tableRows.length > 1) {
        parts.push({ type: 'comparison_table', content: '', data: { rows: tableRows } });
      }
      tableRows = [];
      inTable = false;
    };

    lines.forEach((line, idx) => {
      // Check for scenario header
      if (line.includes('**Scenarios') || line.includes('📊 **Scenario')) {
        flushBlock();
        inScenarioBlock = true;
        return;
      }

      // Check for scenario lines
      if (inScenarioBlock) {
        const scenario = parseScenarioLine(line);
        if (scenario) {
          scenarios.push(scenario);
          return;
        } else if (line.trim() === '' && scenarios.length > 0) {
          flushScenarios();
          return;
        } else if (line.trim() !== '' && scenarios.length > 0) {
          flushScenarios();
        } else if (line.trim() === '') {
          return;
        }
        inScenarioBlock = false;
      }

      // Check for markdown table
      const tableRow = parseComparisonRow(line);
      if (tableRow) {
        if (!inTable) {
          flushBlock();
          inTable = true;
        }
        // Skip separator rows (|---|---|)
        if (!tableRow.every(cell => /^[-:]+$/.test(cell))) {
          tableRows.push(tableRow);
        }
        return;
      } else if (inTable) {
        flushTable();
      }

      // Check for confidence indicators
      if (line.match(/(\d{1,3})%\s*(confidence|probability|chance|POP|win rate)/i)) {
        flushBlock();
        parts.push({ type: 'confidence', content: line.trim() });
        return;
      }

      // Check for insight markers
      if (line.includes('💡') || line.toLowerCase().includes('tip:') || line.toLowerCase().includes('suggestion:')) {
        flushBlock();
        parts.push({ type: 'insight', content: line.replace(/💡/g, '').trim() });
      } else if (line.includes('⚠️') || line.toLowerCase().includes('warning:') || line.toLowerCase().includes('risk:')) {
        flushBlock();
        parts.push({ type: 'warning', content: line.replace(/⚠️/g, '').trim() });
      } else {
        currentBlock.push(line);
      }
    });

    // Flush any remaining content
    if (inScenarioBlock && scenarios.length > 0) flushScenarios();
    if (inTable && tableRows.length > 0) flushTable();
    flushBlock();

    return parts;
  }, [content, watchlist]);

  if (parsedContent.length === 0) {
    return <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>;
  }

  return (
    <div className="space-y-3">
      {parsedContent.map((part, index) => {
        switch (part.type) {
          case 'price':
            return (
              <PriceWidget
                key={index}
                stock={part.data.stock}
                compact
              />
            );

          case 'insight':
            return (
              <div
                key={index}
                className="flex items-start gap-2 rounded-lg bg-primary/10 border border-primary/20 p-3"
              >
                <Lightbulb className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                <p className="text-sm text-primary/90">{part.content}</p>
              </div>
            );

          case 'warning':
            return (
              <div
                key={index}
                className="flex items-start gap-2 rounded-lg bg-destructive/10 border border-destructive/20 p-3"
              >
                <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 flex-shrink-0" />
                <p className="text-sm text-destructive/90">{part.content}</p>
              </div>
            );

          case 'scenario_block':
            return (
              <div key={index} className="rounded-xl border border-border/40 overflow-hidden">
                <div className="px-3 py-2 bg-secondary/40 border-b border-border/30 flex items-center gap-2">
                  <BarChart3 className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-semibold text-foreground">Scenario Analysis</span>
                </div>
                <div className="divide-y divide-border/20">
                  {(part.data.scenarios as ScenarioParsed[]).map((scenario, i) => (
                    <div key={i} className={cn(
                      "flex items-start gap-3 px-3 py-2.5",
                      scenario.color === 'success' && "bg-success/5",
                      scenario.color === 'warning' && "bg-warning/5",
                      scenario.color === 'destructive' && "bg-destructive/5",
                    )}>
                      <div className={cn(
                        "shrink-0 w-6 h-6 rounded-full flex items-center justify-center mt-0.5",
                        scenario.color === 'success' && "bg-success/20",
                        scenario.color === 'warning' && "bg-warning/20",
                        scenario.color === 'destructive' && "bg-destructive/20",
                      )}>
                        {scenario.color === 'success' ? <TrendingUp className="h-3 w-3 text-success" /> :
                         scenario.color === 'destructive' ? <TrendingDown className="h-3 w-3 text-destructive" /> :
                         <Minus className="h-3 w-3 text-warning" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={cn(
                            "text-xs font-bold",
                            scenario.color === 'success' && "text-success",
                            scenario.color === 'warning' && "text-warning",
                            scenario.color === 'destructive' && "text-destructive",
                          )}>
                            {scenario.label}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-secondary/60 text-muted-foreground font-medium">
                            {scenario.probability}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{scenario.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );

          case 'confidence':
            const confidenceMatch = part.content.match(/(\d{1,3})%/);
            const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 50;
            return (
              <div key={index} className="flex items-center gap-3 rounded-lg bg-secondary/40 border border-border/30 p-3">
                <div className="relative w-10 h-10 shrink-0">
                  <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="currentColor"
                      className="text-secondary"
                      strokeWidth="3"
                    />
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      className={cn(
                        confidence >= 70 ? "text-success" : confidence >= 40 ? "text-warning" : "text-destructive"
                      )}
                      strokeWidth="3"
                      strokeDasharray={`${confidence}, 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className={cn(
                    "absolute inset-0 flex items-center justify-center text-[10px] font-bold",
                    confidence >= 70 ? "text-success" : confidence >= 40 ? "text-warning" : "text-destructive"
                  )}>
                    {confidence}%
                  </span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed flex-1">{part.content}</p>
              </div>
            );

          case 'comparison_table':
            const rows = part.data.rows as string[][];
            if (rows.length < 2) return null;
            const headers = rows[0];
            const dataRows = rows.slice(1);
            return (
              <div key={index} className="rounded-xl border border-border/40 overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-secondary/40 border-b border-border/30">
                      {headers.map((h: string, i: number) => (
                        <th key={i} className="px-3 py-2 text-left font-semibold text-foreground">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dataRows.map((row: string[], i: number) => (
                      <tr key={i} className="border-b border-border/20 last:border-0 hover:bg-secondary/20">
                        {row.map((cell: string, j: number) => (
                          <td key={j} className={cn(
                            "px-3 py-2 text-muted-foreground",
                            cell.includes('+') && "text-success font-medium",
                            cell.includes('-') && !cell.includes('---') && "text-destructive font-medium",
                          )}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'text':
          default:
            return (
              <p
                key={index}
                className="text-sm leading-relaxed whitespace-pre-wrap"
              >
                {part.content}
              </p>
            );
        }
      })}
    </div>
  );
};
