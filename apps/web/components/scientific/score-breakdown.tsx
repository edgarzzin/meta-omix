import { cn } from "@/lib/utils";

export interface BreakdownItem {
  key: string;
  label: string;
  value: number;
  weight: number;
  rationale?: string | null;
}

export interface ScoreBreakdownProps {
  items: BreakdownItem[];
  finalScore: number;
  className?: string;
}

export function ScoreBreakdown({ items, finalScore, className }: ScoreBreakdownProps) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {items.map((item) => (
        <BreakdownRow key={item.key} item={item} />
      ))}
      <div className="mt-3 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
        <span className="text-[var(--text-sm)] font-medium text-[var(--fg-default)]">Final score</span>
        <span className="font-mono text-[var(--text-xl)] font-semibold tabular-nums text-[var(--fg-default)]">
          {Math.round(finalScore)}
        </span>
      </div>
    </div>
  );
}

function BreakdownRow({ item }: { item: BreakdownItem }) {
  const pct = Math.max(0, Math.min(100, item.value));
  const weightLabel = `weight ${Math.round(item.weight * 100)}%`;
  return (
    <div className="grid grid-cols-[160px_1fr_auto] items-center gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-[var(--text-sm)] text-[var(--fg-default)]">{item.label}</span>
        {item.rationale ? (
          <span className="line-clamp-1 text-[var(--text-xs)] text-[var(--fg-subtle)]">
            {item.rationale}
          </span>
        ) : null}
      </div>
      <div className="relative h-2 overflow-hidden rounded-[var(--radius-full)] bg-[var(--score-track)]">
        <div
          className="h-full rounded-[var(--radius-full)] bg-[var(--accent-default)] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
          aria-hidden
        />
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono text-[var(--text-sm)] tabular-nums text-[var(--fg-default)]">
          {Math.round(item.value)}
        </span>
        <span className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
          {weightLabel}
        </span>
      </div>
    </div>
  );
}
