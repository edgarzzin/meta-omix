"use client";

import { AlertCircle, RotateCw } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  details?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
  extra?: ReactNode;
}

export function ErrorState({
  title = "Something went wrong",
  description = "An unexpected error occurred. You can retry, or contact support if it persists.",
  details,
  onRetry,
  retryLabel = "Try again",
  className,
  extra,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-6 py-12 text-center",
        className
      )}
    >
      <AlertCircle className="size-8 text-[var(--red-500)]" aria-hidden />
      <div className="flex flex-col gap-1">
        <h3 className="text-[var(--text-lg)] font-semibold text-[var(--fg-default)]">{title}</h3>
        <p className="max-w-md text-[var(--text-sm)] text-[var(--fg-muted)]">{description}</p>
      </div>
      <div className="flex items-center gap-2">
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry} iconLeft={<RotateCw className="size-3.5" />}>
            {retryLabel}
          </Button>
        ) : null}
        {extra}
      </div>
      {details ? (
        <details className="mt-2 max-w-md text-left text-[var(--text-xs)] text-[var(--fg-subtle)]">
          <summary className="cursor-pointer">Technical details</summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-3 font-mono">
            {details}
          </pre>
        </details>
      ) : null}
    </div>
  );
}
