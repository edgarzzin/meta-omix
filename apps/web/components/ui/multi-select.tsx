"use client";

import { Command as CommandPrimitive } from "cmdk";
import { Check, ChevronsUpDown, X } from "lucide-react";
import {
  type KeyboardEvent,
  forwardRef,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/command/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: string;
  count?: number;
  description?: string;
}

export interface MultiSelectProps {
  options: MultiSelectOption[];
  value: string[];
  onValueChange: (next: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** Maximum number of chips visible in the trigger before "+N more" appears. */
  maxVisibleChips?: number;
  /** When true, the popover shows a "Clear all" footer. Default: true. */
  showClearAll?: boolean;
}

/**
 * MultiSelect — typeahead combobox with checkable chips.
 *
 * Used by /search facets (diseases, organisms, dataTypes, sources, tissues)
 * to replace flat checkbox lists. Built on cmdk + Radix Popover.
 */
export const MultiSelect = forwardRef<HTMLButtonElement, MultiSelectProps>(
  (
    {
      options,
      value,
      onValueChange,
      placeholder = "Select…",
      emptyText = "No options found",
      searchPlaceholder = "Search…",
      className,
      disabled,
      ariaLabel,
      maxVisibleChips = 3,
      showClearAll = true,
    },
    ref,
  ) => {
    const [open, setOpen] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const triggerId = useId();

    const valueSet = useMemo(() => new Set(value), [value]);
    const selectedOptions = useMemo(
      () => options.filter((o) => valueSet.has(o.value)),
      [options, valueSet],
    );

    const toggle = useCallback(
      (val: string) => {
        const next = new Set(value);
        if (next.has(val)) next.delete(val);
        else next.add(val);
        onValueChange(Array.from(next));
      },
      [value, onValueChange],
    );

    const clearAll = useCallback(() => {
      onValueChange([]);
    }, [onValueChange]);

    const removeOne = useCallback(
      (val: string) => {
        onValueChange(value.filter((v) => v !== val));
      },
      [value, onValueChange],
    );

    const visibleChips = selectedOptions.slice(0, maxVisibleChips);
    const overflowCount = selectedOptions.length - visibleChips.length;

    const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "ArrowDown" || event.key === "Enter") {
        setOpen(true);
        event.preventDefault();
      }
    };

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            ref={ref}
            id={triggerId}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel ?? placeholder}
            aria-haspopup="listbox"
            aria-expanded={open}
            onKeyDown={onTriggerKeyDown}
            className={cn(
              "group flex min-h-[var(--density-input-h)] w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-default)] px-[var(--density-input-px)] py-1 text-left text-[var(--fg-default)] text-[var(--text-sm)] transition-colors",
              "hover:border-[var(--border-strong)] focus-visible:border-[var(--border-focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
              className,
            )}
          >
            <div className="flex flex-1 flex-wrap items-center gap-1 overflow-hidden">
              {selectedOptions.length === 0 ? (
                <span className="text-[var(--fg-subtle)]">{placeholder}</span>
              ) : (
                <>
                  {visibleChips.map((opt) => (
                    <span
                      key={opt.value}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[var(--text-2xs)]",
                      )}
                    >
                      <span className="max-w-[14ch] truncate">{opt.label}</span>
                      <button
                        type="button"
                        tabIndex={0}
                        aria-label={`Remove ${opt.label}`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          removeOne(opt.value);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            event.stopPropagation();
                            removeOne(opt.value);
                          }
                        }}
                        className="rounded-[var(--radius-xs)] text-[var(--fg-muted)] transition-opacity hover:opacity-70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-focus)]"
                      >
                        <X className="size-3" aria-hidden />
                      </button>
                    </span>
                  ))}
                  {overflowCount > 0 && (
                    <span className="text-[var(--fg-muted)] text-[var(--text-2xs)]">
                      +{overflowCount} more
                    </span>
                  )}
                </>
              )}
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-[var(--fg-subtle)]" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={4}
          className="w-[--radix-popover-trigger-width] p-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            inputRef.current?.focus();
          }}
        >
          <Command shouldFilter>
            <CommandInput ref={inputRef} placeholder={searchPlaceholder} />
            <CommandList>
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => {
                  const isSelected = valueSet.has(option.value);
                  return (
                    <CommandItem
                      key={option.value}
                      value={`${option.label} ${option.value}`}
                      onSelect={() => toggle(option.value)}
                      className="cursor-pointer"
                    >
                      <span
                        className={cn(
                          "mr-2 flex size-4 items-center justify-center rounded-[var(--radius-xs)] border",
                          isSelected
                            ? "border-[var(--accent-default)] bg-[var(--accent-default)] text-[var(--fg-on-accent)]"
                            : "border-[var(--border-default)] bg-transparent",
                        )}
                        aria-hidden
                      >
                        {isSelected ? <Check className="size-3" /> : null}
                      </span>
                      <span className="flex-1 truncate">{option.label}</span>
                      {typeof option.count === "number" ? (
                        <span className="ml-2 text-[var(--fg-subtle)] text-[var(--text-2xs)] tabular-nums">
                          {option.count.toLocaleString()}
                        </span>
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
            {showClearAll && selectedOptions.length > 0 && (
              <div className="border-[var(--border-subtle)] border-t px-2 py-1.5">
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    clearAll();
                  }}
                  className="rounded-[var(--radius-xs)] px-1 text-[var(--fg-muted)] text-[var(--text-xs)] hover:text-[var(--fg-default)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-focus)]"
                >
                  Clear all ({selectedOptions.length})
                </button>
              </div>
            )}
          </Command>
        </PopoverContent>
      </Popover>
    );
  },
);
MultiSelect.displayName = "MultiSelect";

// Re-export CommandPrimitive for downstream typing tests.
export const _internalCommand = CommandPrimitive;
