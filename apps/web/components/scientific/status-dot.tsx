"use client";

import { cn } from "@/lib/utils";

type Tone = "ok" | "warn" | "error" | "off";

const TONE: Record<Tone, { color: string; label: string }> = {
  ok: { color: "bg-[var(--green-500)]", label: "Operational" },
  warn: { color: "bg-[var(--amber-500)]", label: "Degraded" },
  error: { color: "bg-[var(--red-500)]", label: "Down" },
  off: { color: "bg-[var(--fg-disabled)]", label: "Inactive" },
};

export function StatusDot({
  tone,
  label,
  pulse = true,
  size = 8,
  className,
}: {
  tone: Tone;
  label?: string;
  pulse?: boolean;
  size?: number;
  className?: string;
}) {
  const meta = TONE[tone];
  return (
    <span
      role="status"
      aria-label={label ?? meta.label}
      className={cn("relative inline-flex shrink-0 items-center", className)}
      style={{ width: size, height: size }}
    >
      {pulse && tone !== "off" ? (
        <span className={cn("absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping", meta.color)} />
      ) : null}
      <span className={cn("relative rounded-full", meta.color)} style={{ width: size, height: size }} />
    </span>
  );
}
