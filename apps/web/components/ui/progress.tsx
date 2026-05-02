"use client";

import * as ProgressPrimitive from "@radix-ui/react-progress";
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from "react";

import { cn } from "@/lib/utils";

interface ProgressProps extends ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  value?: number | null;
  indeterminate?: boolean;
  tone?: "default" | "ai" | "success";
}

export const Progress = forwardRef<ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, value, indeterminate, tone = "default", ...props }, ref) => {
    const pct = value === null || value === undefined ? 0 : Math.max(0, Math.min(1, value)) * 100;
    const toneClass =
      tone === "ai"
        ? "bg-[var(--ai-default)]"
        : tone === "success"
          ? "bg-[var(--green-500)]"
          : "bg-[var(--accent-default)]";
    return (
      <ProgressPrimitive.Root
        ref={ref}
        className={cn(
          "relative h-1.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--score-track)]",
          className
        )}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            "h-full transition-[transform,width] duration-500 ease-out",
            toneClass,
            indeterminate && "animate-pulse"
          )}
          style={{
            width: indeterminate ? "40%" : `${pct}%`,
            transform: indeterminate ? "translateX(0)" : undefined,
          }}
        />
      </ProgressPrimitive.Root>
    );
  }
);
Progress.displayName = "Progress";
