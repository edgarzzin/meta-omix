"use client";

import { useId, useMemo } from "react";

import { cn } from "@/lib/utils";

export interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
  ariaLabel?: string;
  /** color override; defaults to currentColor for inheritance */
  stroke?: string;
  /** baseline reference rendered as a faint dashed line (e.g. mean) */
  baseline?: number;
}

/**
 * Inline 60×16 SVG sparkline. Pure path math — no charting lib.
 * Inherits color from parent via `currentColor` so it adapts to bands.
 */
export function Sparkline({
  values,
  width = 64,
  height = 18,
  className,
  ariaLabel = "Sparkline",
  stroke,
  baseline,
}: SparklineProps) {
  const id = useId();
  const path = useMemo(() => buildPath(values, width, height), [values, width, height]);
  const baselineY = useMemo(() => {
    if (baseline === undefined || values.length === 0) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (max === min) return height / 2;
    return height - ((baseline - min) / (max - min)) * height;
  }, [baseline, values, height]);

  if (values.length === 0) {
    return (
      <span
        className={cn("inline-block text-[var(--fg-disabled)]", className)}
        aria-label={ariaLabel}
      >
        <svg width={width} height={height} aria-hidden>
          <line
            x1={0}
            x2={width}
            y1={height / 2}
            y2={height / 2}
            stroke="currentColor"
            strokeDasharray="2 2"
          />
        </svg>
      </span>
    );
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      className={cn("inline-block align-middle", className)}
    >
      <title id={`${id}-title`}>{ariaLabel}</title>
      {baselineY != null ? (
        <line
          x1={0}
          x2={width}
          y1={baselineY}
          y2={baselineY}
          stroke="currentColor"
          strokeOpacity={0.18}
          strokeDasharray="2 2"
        />
      ) : null}
      <path d={path} fill="none" stroke={stroke ?? "currentColor"} strokeWidth={1.25} />
    </svg>
  );
}

function buildPath(values: number[], width: number, height: number): string {
  if (values.length === 0) return "";
  if (values.length === 1) {
    const y = height / 2;
    return `M0 ${y} L${width} ${y}`;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = width / (values.length - 1);
  return values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - ((v - min) / span) * height;
      return `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}
