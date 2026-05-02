"use client";

import { useId, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

export interface CitationPoint {
  year: number;
  citations: number;
  label?: string;
  kind?: "original" | "reanalysis" | "unknown";
}

export interface CitationTimelineProps {
  points: CitationPoint[];
  /** Optional explicit min year to anchor the X axis. */
  startYear?: number;
  className?: string;
  height?: number;
  showLegend?: boolean;
}

const PADDING = { top: 16, right: 16, bottom: 32, left: 40 };

/**
 * Cumulative citation timeline.
 *
 * Renders the cumulative citation count over time as a stepped line plus a
 * marker for each paper. Includes an `sr-only` data table fallback for
 * non-visual readers and respects `prefers-reduced-motion`.
 */
export function CitationTimeline({
  points,
  startYear,
  className,
  height = 180,
  showLegend = true,
}: CitationTimelineProps) {
  const titleId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const sorted = useMemo(
    () => [...points].sort((a, b) => a.year - b.year),
    [points],
  );

  const cumulative = useMemo(() => {
    let total = 0;
    return sorted.map((p) => {
      total += p.citations;
      return { ...p, cumulative: total };
    });
  }, [sorted]);

  if (cumulative.length === 0) {
    return (
      <div
        className={cn(
          "rounded-[var(--radius-md)] border border-dashed border-[var(--border-subtle)] p-6 text-center text-[var(--text-sm)] text-[var(--fg-muted)]",
          className,
        )}
      >
        No citation data yet.
      </div>
    );
  }

  const minYear = startYear ?? Math.min(...sorted.map((p) => p.year));
  const maxYear = Math.max(...sorted.map((p) => p.year));
  const maxCum = Math.max(...cumulative.map((p) => p.cumulative)) || 1;
  const width = 540;

  const xScale = (year: number) => {
    if (maxYear === minYear) return PADDING.left + (width - PADDING.left - PADDING.right) / 2;
    return (
      PADDING.left +
      ((year - minYear) / (maxYear - minYear)) * (width - PADDING.left - PADDING.right)
    );
  };
  const yScale = (count: number) => {
    return (
      height -
      PADDING.bottom -
      (count / maxCum) * (height - PADDING.top - PADDING.bottom)
    );
  };

  const path =
    cumulative
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(p.year)} ${yScale(p.cumulative)}`)
      .join(" ");

  const ticks = computeTicks(minYear, maxYear);

  return (
    <figure className={cn("w-full", className)}>
      <svg
        role="img"
        aria-labelledby={titleId}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <title id={titleId}>Cumulative citations from {minYear} to {maxYear}.</title>
        <line
          x1={PADDING.left}
          y1={height - PADDING.bottom}
          x2={width - PADDING.right}
          y2={height - PADDING.bottom}
          className="stroke-[var(--border-subtle)]"
          strokeWidth={1}
        />
        <line
          x1={PADDING.left}
          y1={PADDING.top}
          x2={PADDING.left}
          y2={height - PADDING.bottom}
          className="stroke-[var(--border-subtle)]"
          strokeWidth={1}
        />

        {ticks.map((y) => (
          <g key={y}>
            <line
              x1={xScale(y)}
              x2={xScale(y)}
              y1={height - PADDING.bottom}
              y2={height - PADDING.bottom + 4}
              className="stroke-[var(--border-default)]"
              strokeWidth={1}
            />
            <text
              x={xScale(y)}
              y={height - PADDING.bottom + 16}
              textAnchor="middle"
              className="fill-[var(--fg-subtle)] text-[10px]"
            >
              {y}
            </text>
          </g>
        ))}
        {[0, 0.5, 1].map((frac) => {
          const v = Math.round(maxCum * frac);
          return (
            <g key={frac}>
              <line
                x1={PADDING.left - 4}
                x2={PADDING.left}
                y1={yScale(v)}
                y2={yScale(v)}
                className="stroke-[var(--border-default)]"
                strokeWidth={1}
              />
              <text
                x={PADDING.left - 6}
                y={yScale(v) + 3}
                textAnchor="end"
                className="fill-[var(--fg-subtle)] text-[10px]"
              >
                {v}
              </text>
            </g>
          );
        })}

        <path
          d={path}
          className="fill-none stroke-[var(--accent-default)] motion-reduce:transition-none transition-[d] duration-300"
          strokeWidth={2}
        />

        {cumulative.map((p, i) => {
          const cx = xScale(p.year);
          const cy = yScale(p.cumulative);
          const colorClass =
            p.kind === "reanalysis"
              ? "fill-[var(--ai-soft-fg)]"
              : p.kind === "original"
                ? "fill-[var(--accent-default)]"
                : "fill-[var(--fg-muted)]";
          return (
            <g
              key={`${p.year}-${i}`}
              tabIndex={0}
              role="button"
              aria-label={`${p.year}: ${p.citations} citations${p.label ? ` (${p.label})` : ""}`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              onFocus={() => setHoverIdx(i)}
              onBlur={() => setHoverIdx(null)}
              className="cursor-help focus:outline-none"
            >
              <circle
                cx={cx}
                cy={cy}
                r={hoverIdx === i ? 5.5 : 4}
                className={cn(
                  "transition-[r] duration-200 motion-reduce:transition-none",
                  colorClass,
                )}
              />
              {hoverIdx === i ? (
                <g pointerEvents="none">
                  <rect
                    x={cx + 8}
                    y={cy - 26}
                    rx={4}
                    width={140}
                    height={32}
                    className="fill-[var(--bg-elevated)] stroke-[var(--border-subtle)]"
                  />
                  <text
                    x={cx + 14}
                    y={cy - 12}
                    className="fill-[var(--fg-default)] text-[11px] font-semibold"
                  >
                    {p.year} · {p.citations} cit.
                  </text>
                  {p.label ? (
                    <text
                      x={cx + 14}
                      y={cy - 0}
                      className="fill-[var(--fg-muted)] text-[10px]"
                    >
                      {p.label.slice(0, 30)}
                    </text>
                  ) : null}
                </g>
              ) : null}
            </g>
          );
        })}
      </svg>

      {showLegend ? (
        <figcaption className="mt-2 flex flex-wrap items-center justify-end gap-3 text-[var(--text-2xs)] text-[var(--fg-muted)]">
          <Legend swatch="bg-[var(--accent-default)]" label="original paper" />
          <Legend swatch="bg-[var(--ai-soft-fg)]" label="reanalysis" />
        </figcaption>
      ) : null}

      <table className="sr-only">
        <caption>Citation timeline (cumulative)</caption>
        <thead>
          <tr>
            <th>Year</th>
            <th>Paper</th>
            <th>Kind</th>
            <th>Cumulative citations</th>
          </tr>
        </thead>
        <tbody>
          {cumulative.map((p, i) => (
            <tr key={`${p.year}-${i}-row`}>
              <td>{p.year}</td>
              <td>{p.label ?? "—"}</td>
              <td>{p.kind ?? "unknown"}</td>
              <td>{p.cumulative}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn("size-2 rounded-full", swatch)} aria-hidden />
      {label}
    </span>
  );
}

function computeTicks(min: number, max: number): number[] {
  if (max === min) return [min];
  const span = max - min;
  const step = span <= 6 ? 1 : span <= 12 ? 2 : Math.ceil(span / 6);
  const out: number[] = [];
  for (let y = min; y <= max; y += step) out.push(y);
  if (out[out.length - 1] !== max) out.push(max);
  return out;
}
