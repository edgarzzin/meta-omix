"use client";

import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon, type LucideIcon } from "lucide-react";

import { Sparkline } from "@/components/scientific/sparkline";
import { cn } from "@/lib/utils";

export interface KpiCardProps {
  label: string;
  value: string | number | null;
  /** sub-label shown under the value */
  unit?: string;
  /** Sparkline series, last 30 days */
  trend?: number[];
  /** week-over-week delta percentage (e.g. 12.4 for +12.4%) */
  delta?: number | null;
  icon?: LucideIcon;
  loading?: boolean;
  href?: string;
  className?: string;
}

export function KpiCard({
  label,
  value,
  unit,
  trend,
  delta,
  icon: Icon,
  loading,
  href,
  className,
}: KpiCardProps) {
  const Tag = (href ? "a" : "div") as "a" | "div";
  const content = (
    <Tag
      href={href}
      className={cn(
        "card-shell group relative flex flex-col gap-3 p-4 outline-none focus-visible:border-[var(--border-focus)] focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]",
        href && "hover:bg-[var(--bg-subtle)] cursor-pointer",
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="overline">{label}</span>
        {Icon ? (
          <Icon
            className="size-4 text-[var(--fg-tertiary)] transition-colors group-hover:text-[var(--fg-secondary)] motion-reduce:transition-none"
            strokeWidth={1.75}
          />
        ) : null}
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <div className="skeleton h-7 w-24" />
          ) : (
            <span className="num text-[var(--text-3xl)] font-semibold leading-none tracking-[var(--tracking-tight)] text-[var(--fg-primary)]">
              {value === null || value === undefined ? "—" : value}
            </span>
          )}
          {unit ? (
            <span className="ml-1 text-[var(--text-xs)] text-[var(--fg-tertiary)]">{unit}</span>
          ) : null}
        </div>
        {trend && trend.length > 0 ? (
          <Sparkline
            values={trend}
            width={72}
            height={20}
            ariaLabel={`${label} 30-day trend`}
            stroke="currentColor"
            className="text-[var(--accent-default)] opacity-80"
          />
        ) : null}
      </div>
      {delta !== undefined && delta !== null ? <DeltaPill delta={delta} /> : null}
    </Tag>
  );
  return content;
}

function DeltaPill({ delta }: { delta: number }) {
  const positive = delta > 0.5;
  const negative = delta < -0.5;
  const Icon = positive ? ArrowUpRightIcon : negative ? ArrowDownRightIcon : MinusIcon;
  const color = positive
    ? "text-[var(--green-500)]"
    : negative
      ? "text-[var(--red-500)]"
      : "text-[var(--fg-tertiary)]";
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 text-[var(--text-xs)] font-medium",
        color,
      )}
      aria-label={`Change ${delta.toFixed(1)} percent week-over-week`}
    >
      <Icon className="size-3" strokeWidth={2} />
      <span className="num">
        {delta > 0 ? "+" : ""}
        {delta.toFixed(1)}%
      </span>
      <span className="text-[var(--fg-tertiary)]">vs last week</span>
    </div>
  );
}
