"use client";

import { Cpu, SparklesIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";

export function ProviderChip({ provider, model }: { provider?: string; model?: string }) {
  return (
    <Badge variant="ai" className="px-2 py-1 text-[var(--text-xs)]">
      <Cpu className="size-3" aria-hidden />
      {provider ?? "Ollama"}
      {model ? ` · ${model}` : ""}
    </Badge>
  );
}

export function AIBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[var(--radius-full)] bg-[var(--ai-soft-bg)] px-2 py-0.5 text-[var(--text-2xs)] font-medium text-[var(--ai-soft-fg)]">
      <SparklesIcon className="size-3" aria-hidden />
      {children}
    </span>
  );
}
