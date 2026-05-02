import { ArrowDown, ArrowUp, Minus } from "lucide-react";

import { cn, scoreBand } from "@/lib/utils";

export interface ScoreBadgeProps {
  value: number | null | undefined;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

const SIZE = {
  sm: { box: "h-8 w-12 text-[var(--text-sm)]", icon: "size-3" },
  md: { box: "h-10 w-14 text-[var(--text-md)]", icon: "size-3.5" },
  lg: { box: "h-12 w-16 text-[var(--text-xl)]", icon: "size-4" },
};

const BAND_LABEL = {
  high: "High opportunity",
  mid: "Moderate opportunity",
  low: "Low opportunity",
  unknown: "Not scored",
};

export function ScoreBadge({ value, size = "md", showLabel = false, className }: ScoreBadgeProps) {
  const band = scoreBand(value);
  const num = value === null || value === undefined ? "—" : Math.round(value).toString();
  const Icon = band === "high" ? ArrowUp : band === "low" ? ArrowDown : Minus;
  const colorClass =
    band === "high"
      ? "border-[var(--score-high)] text-[var(--score-high)]"
      : band === "mid"
        ? "border-[var(--score-mid)] text-[var(--score-mid)]"
        : band === "low"
          ? "border-[var(--score-low)] text-[var(--score-low)]"
          : "border-[var(--border-default)] text-[var(--fg-muted)]";

  return (
    <div className={cn("inline-flex items-center gap-2", className)} aria-label={BAND_LABEL[band]}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-[var(--radius-md)] border-2 font-mono font-semibold tabular-nums",
          SIZE[size].box,
          colorClass
        )}
      >
        {num}
      </span>
      {showLabel ? (
        <span className="inline-flex items-center gap-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
          <Icon className={SIZE[size].icon} aria-hidden /> {BAND_LABEL[band]}
        </span>
      ) : null}
    </div>
  );
}
