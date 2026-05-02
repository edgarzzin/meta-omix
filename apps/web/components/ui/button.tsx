import { Slot, Slottable } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { type ButtonHTMLAttributes, forwardRef } from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] font-medium transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--accent-default)] text-[var(--fg-on-accent)] hover:bg-[var(--accent-hover)]",
        secondary:
          "bg-[var(--bg-subtle)] text-[var(--fg-default)] hover:bg-[var(--bg-muted)] border border-[var(--border-subtle)]",
        ghost: "text-[var(--fg-default)] hover:bg-[var(--bg-subtle)]",
        outline:
          "border border-[var(--border-default)] bg-transparent text-[var(--fg-default)] hover:bg-[var(--bg-subtle)]",
        destructive:
          "bg-[var(--red-500)] text-white hover:bg-[var(--red-600)]",
        ai: "bg-[var(--ai-soft-bg)] text-[var(--ai-soft-fg)] hover:opacity-80",
        link: "text-[var(--accent-default)] underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-[var(--density-button-h-sm)] px-3 text-[var(--text-xs)]",
        default: "h-[var(--density-button-h)] px-4 text-[var(--text-sm)]",
        lg: "h-[calc(var(--density-button-h)+4px)] px-5 text-[var(--text-md)]",
        icon: "h-[var(--density-button-h)] w-[var(--density-button-h)]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild, loading, disabled, iconLeft, iconRight, children, ...props },
    ref
  ) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : props.type ?? "button"}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : iconLeft}
        <Slottable>{children}</Slottable>
        {!loading && iconRight}
      </Comp>
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
