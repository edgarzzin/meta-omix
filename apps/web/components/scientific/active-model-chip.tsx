"use client";

import { ChevronDown, Cpu, Download, Zap } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystemStatus } from "@/lib/queries";
import { formatGB } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ActiveModelChip() {
  const { data, isLoading } = useSystemStatus();

  if (isLoading || !data) {
    return <Skeleton className="h-7 w-44" />;
  }

  const installed = data.ollama_models;
  const active = data.active_chat_model;
  const isOnline = data.ollama.healthy;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-2 rounded-[var(--radius-full)] border px-2.5 py-1 text-[var(--text-xs)] transition-colors",
            isOnline
              ? "border-[var(--ai-soft-bg)] bg-[var(--ai-soft-bg)] text-[var(--ai-soft-fg)] hover:opacity-80"
              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg-muted)]"
          )}
        >
          <Cpu className="size-3.5" aria-hidden />
          {active ? (
            <>
              <span className="font-mono">{active}</span>
              <Zap className="size-3 opacity-70" aria-hidden />
            </>
          ) : (
            <span>No model loaded</span>
          )}
          <ChevronDown className="size-3 opacity-60" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Active model</DropdownMenuLabel>
        {active ? (
          <DropdownMenuItem>
            <Cpu className="size-4" />
            <div className="flex flex-col">
              <span className="font-mono text-[var(--text-sm)]">{active}</span>
              <span className="text-[var(--text-2xs)] text-[var(--fg-subtle)]">
                used for summaries and reports
              </span>
            </div>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled>No models installed</DropdownMenuItem>
        )}

        {installed.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Installed</DropdownMenuLabel>
            {installed.slice(0, 6).map((m) => (
              <DropdownMenuItem key={m.name}>
                <Cpu className="size-4 opacity-60" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-mono text-[var(--text-sm)]">{m.name}</span>
                  <span className="text-[var(--text-2xs)] text-[var(--fg-subtle)]">
                    {formatGB(m.size_bytes)}
                    {m.parameter_size ? ` · ${m.parameter_size}` : ""}
                  </span>
                </div>
              </DropdownMenuItem>
            ))}
          </>
        ) : null}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/models">
            <Download className="size-4" /> Manage models
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
