import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[var(--radius-full)] px-2 py-[2px] text-[var(--text-2xs)] font-medium leading-none whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-[var(--bg-subtle)] text-[var(--fg-muted)] border border-[var(--border-subtle)]",
        accent: "bg-[var(--accent-soft-bg)] text-[var(--accent-soft-fg)]",
        success: "bg-[color-mix(in_srgb,var(--green-500)_15%,transparent)] text-[var(--green-600)]",
        warning: "bg-[color-mix(in_srgb,var(--amber-500)_15%,transparent)] text-[var(--amber-600)]",
        danger: "bg-[color-mix(in_srgb,var(--red-500)_15%,transparent)] text-[var(--red-600)]",
        info: "bg-[color-mix(in_srgb,var(--blue-500)_15%,transparent)] text-[var(--blue-500)]",
        ai: "bg-[var(--ai-soft-bg)] text-[var(--ai-soft-fg)]",
      },
    },
    defaultVariants: { variant: "neutral" },
  }
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
