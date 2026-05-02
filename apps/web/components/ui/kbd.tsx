import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Kbd({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-1.5 font-sans text-[10px] font-medium text-[var(--fg-secondary)] tabular-nums leading-none",
        className,
      )}
      {...props}
    >
      {children}
    </kbd>
  );
}
