"use client";

import { useReducedMotion, useMotionValue, useTransform, animate } from "framer-motion";
import { useEffect, useId, useState } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn, scoreBand } from "@/lib/utils";

export interface ScoreSubarc {
  key: string;
  label: string;
  value: number;
  weight: number;
  rationale?: string | null;
}

export interface ScoreRadialProps {
  value: number | null | undefined;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
  className?: string;
  components?: ScoreSubarc[];
}

const SUBARC_BAND_THICKNESS = 6;
const SUBARC_GAP_DEG = 4;

export function ScoreRadial({
  value,
  size = 160,
  strokeWidth = 12,
  showLabel = true,
  className,
  components,
}: ScoreRadialProps) {
  const v = value ?? 0;
  const band = scoreBand(value);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - v / 100);
  const titleId = useId();

  const colorClass =
    band === "high"
      ? "stroke-[var(--score-high)]"
      : band === "mid"
        ? "stroke-[var(--score-mid)]"
        : band === "low"
          ? "stroke-[var(--score-low)]"
          : "stroke-[var(--fg-muted)]";

  const subRadius = radius - strokeWidth / 2 - SUBARC_BAND_THICKNESS - 2;
  const totalGap = SUBARC_GAP_DEG * (components?.length ?? 0);
  const usableArc = 360 - totalGap;

  const subArcs = (components ?? []).map((c, idx, arr) => {
    const arcSpan = (c.weight / arr.reduce((acc, x) => acc + x.weight, 0)) * usableArc;
    const startDeg =
      arr.slice(0, idx).reduce((acc, x) => {
        const span = (x.weight / arr.reduce((s, y) => s + y.weight, 0)) * usableArc;
        return acc + span + SUBARC_GAP_DEG;
      }, -90);
    const valuePct = Math.max(0, Math.min(100, c.value)) / 100;
    return {
      ...c,
      startDeg,
      arcSpan,
      filledArc: arcSpan * valuePct,
    };
  });

  return (
    <TooltipProvider delayDuration={150}>
      <div
        className={cn(
          "relative inline-flex items-center justify-center",
          className,
        )}
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-labelledby={titleId}
        >
          <title id={titleId}>
            {value === null || value === undefined
              ? "Opportunity score not yet computed"
              : `Opportunity score ${Math.round(v)} out of 100`}
          </title>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-[var(--score-track)]"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={cn(
              "transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none",
              colorClass,
            )}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
          {subArcs.map((arc) => (
            <SubArc
              key={arc.key}
              cx={size / 2}
              cy={size / 2}
              r={subRadius}
              startDeg={arc.startDeg}
              spanDeg={arc.arcSpan}
              filledDeg={arc.filledArc}
              label={arc.label}
              value={arc.value}
              weight={arc.weight}
              rationale={arc.rationale}
            />
          ))}
        </svg>
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          aria-hidden
        >
          <ScoreNumber value={value} />
          {showLabel ? (
            <span className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
              Opportunity
            </span>
          ) : null}
        </div>
      </div>
      {components && components.length > 0 ? (
        <table className="sr-only" aria-label="Score components data">
          <thead>
            <tr>
              <th>Component</th>
              <th>Score</th>
              <th>Weight</th>
              <th>Rationale</th>
            </tr>
          </thead>
          <tbody>
            {components.map((c) => (
              <tr key={c.key}>
                <td>{c.label}</td>
                <td>{Math.round(c.value)}</td>
                <td>{Math.round(c.weight * 100)}%</td>
                <td>{c.rationale}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </TooltipProvider>
  );
}

/**
 * FE-GAP-032 — score reveal animation. The numeric center counts up from 0
 * to the final value over `--motion-deliberate` (480ms). With
 * `prefers-reduced-motion`, the value is set instantly.
 */
function ScoreNumber({ value }: { value: number | null | undefined }) {
  const reduced = useReducedMotion();
  const target = value ?? 0;
  const motion = useMotionValue(0);
  const display = useTransform(motion, (n) => Math.round(n));
  const [shown, setShown] = useState<number>(reduced ? target : 0);

  useEffect(() => {
    if (value === null || value === undefined) {
      setShown(0);
      return;
    }
    if (reduced) {
      setShown(target);
      motion.set(target);
      return;
    }
    motion.set(0);
    const controls = animate(motion, target, {
      duration: 0.48,
      ease: [0.2, 0, 0, 1],
    });
    const unsub = display.on("change", (n) => setShown(n));
    return () => {
      controls.stop();
      unsub();
    };
  }, [target, reduced, value, motion, display]);

  if (value === null || value === undefined) {
    return (
      <span className="font-mono text-[var(--text-3xl)] font-semibold tabular-nums text-[var(--fg-default)]">
        —
      </span>
    );
  }

  return (
    <span className="font-mono text-[var(--text-3xl)] font-semibold tabular-nums text-[var(--fg-default)]">
      {shown}
    </span>
  );
}

function SubArc({
  cx,
  cy,
  r,
  startDeg,
  spanDeg,
  filledDeg,
  label,
  value,
  weight,
  rationale,
}: {
  cx: number;
  cy: number;
  r: number;
  startDeg: number;
  spanDeg: number;
  filledDeg: number;
  label: string;
  value: number;
  weight: number;
  rationale?: string | null;
}) {
  const [hovered, setHovered] = useState(false);
  const totalArc = describeArc(cx, cy, r, startDeg, startDeg + spanDeg);
  const filledArc =
    filledDeg > 0
      ? describeArc(cx, cy, r, startDeg, startDeg + filledDeg)
      : null;

  const valueBand = scoreBand(value);
  const fillClass =
    valueBand === "high"
      ? "stroke-[var(--score-high)]"
      : valueBand === "mid"
        ? "stroke-[var(--score-mid)]"
        : "stroke-[var(--score-low)]";

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <g
          tabIndex={0}
          role="button"
          aria-label={`${label}: score ${Math.round(value)}, weight ${Math.round(weight * 100)} percent`}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          className="cursor-help focus:outline-none"
        >
          <path
            d={totalArc}
            fill="none"
            strokeWidth={SUBARC_BAND_THICKNESS}
            className="stroke-[var(--score-track)]"
            strokeLinecap="round"
          />
          {filledArc ? (
            <path
              d={filledArc}
              fill="none"
              strokeWidth={
                hovered ? SUBARC_BAND_THICKNESS + 2 : SUBARC_BAND_THICKNESS
              }
              className={cn(
                "transition-all duration-200 ease-out motion-reduce:transition-none",
                fillClass,
              )}
              strokeLinecap="round"
              opacity={hovered ? 1 : 0.85}
            />
          ) : null}
        </g>
      </TooltipTrigger>
      <TooltipContent>
        <div className="flex max-w-xs flex-col gap-0.5">
          <div className="font-medium text-[var(--text-sm)]">{label}</div>
          <div className="text-[var(--text-2xs)] tabular-nums">
            score {Math.round(value)} · weight {Math.round(weight * 100)}%
          </div>
          {rationale ? (
            <div className="text-[var(--text-2xs)] opacity-80">
              {rationale}
            </div>
          ) : null}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngleDeg: number,
  endAngleDeg: number,
): string {
  const start = polarToCartesian(cx, cy, r, endAngleDeg);
  const end = polarToCartesian(cx, cy, r, startAngleDeg);
  const largeArcFlag = endAngleDeg - startAngleDeg <= 180 ? "0" : "1";
  return [
    "M",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
  ].join(" ");
}

function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number,
): { x: number; y: number } {
  const angleRad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}
