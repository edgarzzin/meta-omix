"use client";

import { Maximize2Icon, Minimize2Icon } from "lucide-react";

import { useDensity } from "@/hooks/use-density";

export function DensityToggle() {
  const [density, setDensity] = useDensity();
  const next = density === "compact" ? "comfortable" : "compact";
  const Icon = density === "compact" ? Maximize2Icon : Minimize2Icon;
  return (
    <button
      type="button"
      onClick={() => setDensity(next)}
      aria-label={`Switch to ${next} density (current: ${density})`}
      title={`Density: ${density}. Click for ${next}.`}
      className="grid size-8 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none"
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </button>
  );
}
