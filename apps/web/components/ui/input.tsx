import { type InputHTMLAttributes, forwardRef } from "react";

import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "flex h-[var(--density-input-h)] w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-default)] px-[var(--density-input-px)] py-1 text-[var(--text-sm)] text-[var(--fg-default)] placeholder:text-[var(--fg-subtle)] focus-visible:border-[var(--border-focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
