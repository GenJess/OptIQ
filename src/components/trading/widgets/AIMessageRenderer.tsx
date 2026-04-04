import { useMemo } from 'react';
import { Stock, OrderIntent } from '@/types/trading';
import { PriceWidget } from './PriceWidget';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus, BarChart3 } from 'lucide-react';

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
  const match = line.match(/^\|(.+)\|$/);
  if (!match) return null;
  return match[1].split('|').map(cell => cell.trim());
};

// Simple inline markdown: **bold**, *italic*
const renderInlineMarkdown = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
};

export const AIMessageRenderer = ({
  content,
  watchlist,
}: AIMessageRendererProps) => {
  const parsedContent = useMemo(() => {
    const parts: ParsedContent[] = [];

    const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/);
    let remainingContent = content;

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (parsed.type === 'order_intent') {
          parts.push({
            type: 'insight',
            content: `Trade ticket ready — ${parsed.side?.toUpperCase()} ${parsed.quantity} ${parsed.symbol}`,
          });
          remainingContent = content.replace(jsonMatch[0], '').trim();
        }
      } catch { /* ignore */ }
    }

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
          const symbolPattern = /\b(SPY|QQQ|TSLA|NVDA|AAPL|MSFT|AMZN|GOOGL|META|AMD|INTC|PLUG)\b/gi;
          const mentions = text.match(symbolPattern);

          parts.push({ type: 'text', content: text });

          if (mentions && mentions.length > 0) {
            const uniqueSymbols = [...new Set(mentions.map(m => m.toUpperCase()))];
            uniqueSymbols.forEach(symbol => {
              const stock = watchlist.find(s => s.symbol === symbol);
              if (stock && stock.price > 0) {
                parts.push({ type: 'price', content: '', data: { stock } });
              }
            });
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

    lines.forEach((line) => {
      if (line.includes('**Scenarios') || line.includes('📊 **Scenario')) {
        flushBlock();
        inScenarioBlock = true;
        return;
      }

      if (inScenarioBlock) {
        const scenario = parseScenarioLine(line);
        if (scenario) { scenarios.push(scenario); return; }
        if (line.trim() === '' && scenarios.length > 0) { flushScenarios(); return; }
        if (line.trim() !== '' && scenarios.length > 0) { flushScenarios(); }
        else if (line.trim() === '') { return; }
        inScenarioBlock = false;
      }

      const tableRow = parseComparisonRow(line);
      if (tableRow) {
        if (!inTable) { flushBlock(); inTable = true; }
        if (!tableRow.every(cell => /^[-:]+$/.test(cell))) { tableRows.push(tableRow); }
        return;
      } else if (inTable) { flushTable(); }

      // Confidence — render inline, not as a heavy card
      if (line.match(/(\d{1,3})%\s*(confidence|probability|chance|POP|win rate)/i)) {
        flushBlock();
        parts.push({ type: 'confidence', content: line.trim() });
        return;
      }

      // Insights — subtle left-border accent
      if (line.includes('💡') || line.toLowerCase().includes('tip:') || line.toLowerCase().includes('suggestion:')) {
        flushBlock();
        parts.push({ type: 'insight', content: line.replace(/💡/g, '').trim() });
      }
      // Warnings — amber left-border accent
      else if (line.includes('⚠️') || line.toLowerCase().includes('warning:') || line.toLowerCase().includes('risk:')) {
        flushBlock();
        parts.push({ type: 'warning', content: line.replace(/⚠️/g, '').trim() });
      }
      else {
        currentBlock.push(line);
      }
    });

    if (inScenarioBlock && scenarios.length > 0) flushScenarios();
    if (inTable && tableRows.length > 0) flushTable();
    flushBlock();

    return parts;
  }, [content, watchlist]);

  if (parsedContent.length === 0) {
    return <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>;
  }

  return (
    <div className="space-y-2">
      {parsedContent.map((part, index) => {
        switch (part.type) {
          case 'price':
            return <PriceWidget key={index} stock={part.data.stock} compact />;

          case 'insight':
            return (
              <div key={index} className="border-l-2 border-primary/50 pl-3 py-1">
                <p className="text-sm text-foreground/90 leading-relaxed">
                  {renderInlineMarkdown(part.content)}
                </p>
              </div>
            );

          case 'warning':
            return (
              <div key={index} className="border-l-2 border-amber-500/50 pl-3 py-1">
                <p className="text-sm text-foreground/80 leading-relaxed">
                  {renderInlineMarkdown(part.content)}
                </p>
              </div>
            );

          case 'scenario_block':
            return (
              <div key={index} className="rounded-lg bg-secondary/20 overflow-hidden mt-1 mb-1">
                <div className="px-3 py-1.5 flex items-center gap-1.5 border-b border-border/20">
                  <BarChart3 className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] font-medium text-muted-foreground">Scenarios</span>
                </div>
                <div className="divide-y divide-border/10">
                  {(part.data.scenarios as ScenarioParsed[]).map((scenario, i) => (
                    <div key={i} className="flex items-center gap-2.5 px-3 py-2">
                      {scenario.color === 'success' ? <TrendingUp className="h-3 w-3 text-success shrink-0" /> :
                       scenario.color === 'destructive' ? <TrendingDown className="h-3 w-3 text-destructive shrink-0" /> :
                       <Minus className="h-3 w-3 text-muted-foreground shrink-0" />}
                      <span className={cn(
                        "text-xs font-medium w-10 shrink-0",
                        scenario.color === 'success' && "text-success",
                        scenario.color === 'warning' && "text-muted-foreground",
                        scenario.color === 'destructive' && "text-destructive",
                      )}>
                        {scenario.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground/70 shrink-0">
                        {scenario.probability}
                      </span>
                      <span className="text-xs text-foreground/70 flex-1 min-w-0 truncate">{scenario.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            );

          case 'confidence': {
            const confidenceMatch = part.content.match(/(\d{1,3})%/);
            const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 50;
            return (
              <p key={index} className="text-sm leading-relaxed">
                {renderInlineMarkdown(part.content.replace(/(\d{1,3})%/, ''))}
                <span className={cn(
                  "inline-flex items-center ml-1 px-2 py-0.5 rounded-full text-[11px] font-semibold",
                  confidence >= 70 ? "bg-success/15 text-success" :
                  confidence >= 40 ? "bg-amber-500/15 text-amber-500" :
                  "bg-destructive/15 text-destructive"
                )}>
                  {confidence}%
                </span>
              </p>
            );
          }

          case 'comparison_table': {
            const rows = part.data.rows as string[][];
            if (rows.length < 2) return null;
            const headers = rows[0];
            const dataRows = rows.slice(1);
            return (
              <div key={index} className="rounded-lg border border-border/30 overflow-hidden mt-1 mb-1">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-secondary/30 border-b border-border/20">
                      {headers.map((h: string, i: number) => (
                        <th key={i} className="px-2.5 py-1.5 text-left font-medium text-muted-foreground">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dataRows.map((row: string[], i: number) => (
                      <tr key={i} className="border-b border-border/10 last:border-0">
                        {row.map((cell: string, j: number) => (
                          <td key={j} className={cn(
                            "px-2.5 py-1.5 text-foreground/70",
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
          }

          case 'text':
          default:
            return (
              <p key={index} className="text-sm leading-relaxed whitespace-pre-wrap">
                {renderInlineMarkdown(part.content)}
              </p>
            );
        }
      })}
    </div>
  );
};
