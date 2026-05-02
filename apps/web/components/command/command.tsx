"use client";

import { Command as CommandPrimitive } from "cmdk";
import { SearchIcon } from "lucide-react";
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from "react";

import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";

/* ============================================================
 * Root
 * ============================================================ */
export const Command = forwardRef<
  ElementRef<typeof CommandPrimitive>,
  ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className, ...props }, ref) => (
  <CommandPrimitive
    ref={ref}
    className={cn(
      "flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-xl)] bg-[var(--bg-elevated)] text-[var(--fg-primary)]",
      className,
    )}
    {...props}
  />
));
Command.displayName = "Command";

/* ============================================================
 * Input — Raycast-style header
 * ============================================================ */
export const CommandInput = forwardRef<
  ElementRef<typeof CommandPrimitive.Input>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.Input>
>(({ className, ...props }, ref) => (
  <div className="flex h-14 items-center gap-3 border-b border-[var(--border-subtle)] px-4">
    <SearchIcon
      className="size-[18px] shrink-0 text-[var(--fg-tertiary)]"
      strokeWidth={1.75}
      aria-hidden
    />
    <CommandPrimitive.Input
      ref={ref}
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      className={cn(
        "flex h-full w-full bg-transparent text-[var(--text-md)] tracking-[var(--tracking-snug)] text-[var(--fg-primary)] outline-none placeholder:text-[var(--fg-tertiary)] disabled:cursor-not-allowed disabled:opacity-60",
        // Suppress the global :focus-visible ring — the entire modal IS the focus context.
        "focus:outline-none focus-visible:outline-none focus:!shadow-none focus-visible:!shadow-none focus:ring-0 focus-visible:ring-0",
        className,
      )}
      {...props}
    />
    <Kbd className="hidden sm:inline-flex">esc</Kbd>
  </div>
));
CommandInput.displayName = "CommandInput";

/* ============================================================
 * List — slim scrollbar, generous max
 * ============================================================ */
export const CommandList = forwardRef<
  ElementRef<typeof CommandPrimitive.List>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.List>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.List
    ref={ref}
    className={cn(
      "max-h-[440px] min-h-[80px] overflow-y-auto overflow-x-hidden",
      "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--border-default)] [&::-webkit-scrollbar-track]:bg-transparent",
      className,
    )}
    style={{ scrollbarGutter: "stable" }}
    {...props}
  />
));
CommandList.displayName = "CommandList";

/* ============================================================
 * Empty
 * ============================================================ */
export const CommandEmpty = forwardRef<
  ElementRef<typeof CommandPrimitive.Empty>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>
>(({ className, children, ...props }, ref) => (
  <CommandPrimitive.Empty
    ref={ref}
    className={cn(
      "flex flex-col items-center justify-center gap-2 px-6 py-10 text-center text-[var(--text-sm)] text-[var(--fg-tertiary)]",
      className,
    )}
    {...props}
  >
    {children ?? "No results."}
  </CommandPrimitive.Empty>
));
CommandEmpty.displayName = "CommandEmpty";

/* ============================================================
 * Group
 * ============================================================ */
export const CommandGroup = forwardRef<
  ElementRef<typeof CommandPrimitive.Group>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.Group>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Group
    ref={ref}
    className={cn(
      "overflow-hidden px-2 pb-1.5 text-[var(--fg-primary)]",
      // Group heading: small caps overline
      "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[var(--text-2xs)] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[var(--tracking-caps)] [&_[cmdk-group-heading]]:text-[var(--fg-tertiary)]",
      className,
    )}
    {...props}
  />
));
CommandGroup.displayName = "CommandGroup";

/* ============================================================
 * Item — Raycast row (icon box + text + shortcut)
 * ============================================================ */
export const CommandItem = forwardRef<
  ElementRef<typeof CommandPrimitive.Item>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.Item>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Item
    ref={ref}
    className={cn(
      // base
      "group relative flex h-9 cursor-default select-none items-center gap-3 rounded-[var(--radius-md)] px-2 text-[var(--text-sm)] outline-none transition-colors duration-[var(--motion-fast)] ease-[var(--ease-standard)] motion-reduce:transition-none",
      // selected (cmdk uses data-selected)
      "data-[selected=true]:bg-[var(--accent-soft-bg)] data-[selected=true]:text-[var(--fg-primary)]",
      // disabled
      "data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50",
      // left accent bar when selected (Linear-tier detail)
      "before:absolute before:left-0 before:top-1/2 before:h-4 before:w-0.5 before:-translate-y-1/2 before:rounded-full before:bg-[var(--accent-default)] before:opacity-0 before:transition-opacity data-[selected=true]:before:opacity-100",
      // icon child receives subtle bg on hover/select
      "[&>svg:first-child]:size-[18px] [&>svg:first-child]:shrink-0 [&>svg:first-child]:text-[var(--fg-tertiary)] data-[selected=true]:[&>svg:first-child]:text-[var(--accent-default)]",
      className,
    )}
    {...props}
  />
));
CommandItem.displayName = "CommandItem";

/* ============================================================
 * Separator
 * ============================================================ */
export const CommandSeparator = forwardRef<
  ElementRef<typeof CommandPrimitive.Separator>,
  ComponentPropsWithoutRef<typeof CommandPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <CommandPrimitive.Separator
    ref={ref}
    className={cn("my-1 h-px bg-[var(--border-subtle)]", className)}
    {...props}
  />
));
CommandSeparator.displayName = "CommandSeparator";

/* ============================================================
 * Shortcut (right-aligned kbd cluster)
 * ============================================================ */
export const CommandShortcut = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement>) => (
  <span
    className={cn(
      "ml-auto inline-flex items-center gap-1 text-[var(--text-2xs)] text-[var(--fg-tertiary)] opacity-0 transition-opacity duration-[var(--motion-fast)] group-data-[selected=true]:opacity-100 motion-reduce:transition-none",
      className,
    )}
    {...props}
  />
);
