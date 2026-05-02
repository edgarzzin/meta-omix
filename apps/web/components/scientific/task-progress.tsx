"use client";

import { CheckCircle2, CircleAlert, Loader2 } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { useTask } from "@/lib/queries";
import { cn } from "@/lib/utils";

export interface TaskProgressProps {
  taskId: string | null;
  label?: string;
  successLabel?: string;
  onComplete?: (success: boolean) => void;
  tone?: "default" | "ai" | "success";
  compact?: boolean;
  className?: string;
}

export function TaskProgress({
  taskId,
  label,
  successLabel,
  onComplete,
  tone = "default",
  compact,
  className,
}: TaskProgressProps) {
  const { data } = useTask(taskId, {
    onComplete: (t) => onComplete?.(!!t.successful),
  });

  if (!taskId) return null;

  const state = data?.state ?? "QUEUED";
  const progress = data?.progress ?? null;
  const message = data?.message ?? null;
  const ready = data?.ready ?? false;
  const success = data?.successful;

  let tip = label ?? "Working…";
  if (state === "QUEUED" || state === "PENDING") tip = "Queued…";
  else if (state === "STARTED") tip = label ?? "Started…";
  else if (state === "PROGRESS") tip = message ?? label ?? "Working…";
  else if (state === "SUCCESS") tip = successLabel ?? "Done.";
  else if (state === "FAILURE") tip = data?.error ?? "Failed.";

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div
        className={cn(
          "flex items-center gap-2 text-[var(--text-sm)]",
          ready && success ? "text-[var(--green-600)]" : "text-[var(--fg-muted)]"
        )}
      >
        {!ready ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : success ? (
          <CheckCircle2 className="size-3.5" aria-hidden />
        ) : (
          <CircleAlert className="size-3.5 text-[var(--red-500)]" aria-hidden />
        )}
        <span className="truncate">{tip}</span>
        {progress !== null ? (
          <span className="ml-auto font-mono tabular-nums text-[var(--text-xs)] text-[var(--fg-subtle)]">
            {Math.round(progress * 100)}%
          </span>
        ) : null}
      </div>
      {!compact ? (
        <Progress
          value={progress}
          indeterminate={progress === null && !ready}
          tone={tone}
        />
      ) : null}
    </div>
  );
}
