import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  illustration?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}

export function EmptyState({ illustration, title, description, actions, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "card-shell flex flex-col items-center justify-center gap-4 border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      {illustration ? (
        <div className="grid size-12 place-items-center rounded-[var(--radius-full)] bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
          {illustration}
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <h3 className="text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)] text-[var(--fg-primary)]">
          {title}
        </h3>
        {description ? (
          <p className="mx-auto max-w-md text-[var(--text-sm)] text-[var(--fg-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center justify-center gap-2">{actions}</div> : null}
    </div>
  );
}
