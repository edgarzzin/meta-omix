"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

const SEQ: Array<{ value: "light" | "dark" | "system"; icon: LucideIcon; label: string }> = [
  { value: "light", icon: Sun, label: "Light" },
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "system", icon: Monitor, label: "System" },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <div className="size-8" aria-hidden />;

  const idx = Math.max(0, SEQ.findIndex((s) => s.value === theme));
  const current = SEQ[idx] ?? SEQ[0]!;
  const next = SEQ[(idx + 1) % SEQ.length] ?? SEQ[0]!;
  const Icon = current.icon;

  return (
    <button
      type="button"
      onClick={() => setTheme(next.value)}
      aria-label={`Theme: ${current.label}. Click for ${next.label}.`}
      title={`Theme: ${current.label}. Click for ${next.label}.`}
      className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none"
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </button>
  );
}
