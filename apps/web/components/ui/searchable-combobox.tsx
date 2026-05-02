"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { type ReactNode, forwardRef, useId, useMemo, useRef, useState } from "react";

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

export interface ComboboxOption<T = string> {
  value: T;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
}

export interface SearchableComboboxProps<T = string> {
  options: ComboboxOption<T>[];
  value: T | null;
  onValueChange: (next: T | null) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** Render chip/pill on the trigger when selected. */
  renderTrigger?: (option: ComboboxOption<T> | null) => ReactNode;
  /** Allow clearing the value via Backspace when focused. Default: true. */
  allowClear?: boolean;
  /** Set to false to skip cmdk's client-side filter (for async/remote results). Default: true. */
  filterClient?: boolean;
  /** Called when the input text changes — useful for server-side search. */
  onSearchChange?: (next: string) => void;
}

/**
 * SearchableCombobox — single-value typeahead.
 *
 * Used by /compare slot pickers, BYOK provider domain switcher (FE-GAP-060),
 * and any other place a `<Select>` would feel coarse with > 8 options.
 */
function SearchableComboboxInner<T extends string = string>(
  {
    options,
    value,
    onValueChange,
    placeholder = "Select…",
    searchPlaceholder = "Search…",
    emptyText = "No options.",
    className,
    disabled,
    ariaLabel,
    renderTrigger,
    allowClear = true,
    filterClient = true,
    onSearchChange,
  }: SearchableComboboxProps<T>,
  ref: React.Ref<HTMLButtonElement>,
) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerId = useId();

  const grouped = useMemo(() => {
    const map = new Map<string, ComboboxOption<T>[]>();
    for (const opt of options) {
      const key = opt.group ?? "__default";
      const bucket = map.get(key);
      if (bucket) bucket.push(opt);
      else map.set(key, [opt]);
    }
    return Array.from(map.entries());
  }, [options]);

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  const onSelect = (next: T) => {
    onValueChange(next);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          ref={ref}
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={ariaLabel ?? placeholder}
          onKeyDown={(event) => {
            if (
              allowClear &&
              (event.key === "Backspace" || event.key === "Delete") &&
              !open &&
              selected
            ) {
              event.preventDefault();
              onValueChange(null);
            }
          }}
          className={cn(
            "flex h-[var(--density-input-h)] w-full items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-default)] px-[var(--density-input-px)] py-1 text-left text-[var(--fg-default)] text-[var(--text-sm)] transition-colors",
            "hover:border-[var(--border-strong)] focus-visible:border-[var(--border-focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          <span className="flex-1 truncate">
            {renderTrigger ? (
              renderTrigger(selected)
            ) : selected ? (
              <span>{selected.label}</span>
            ) : (
              <span className="text-[var(--fg-subtle)]">{placeholder}</span>
            )}
          </span>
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
        <Command shouldFilter={filterClient}>
          <CommandInput
            ref={inputRef}
            placeholder={searchPlaceholder}
            onValueChange={onSearchChange}
          />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            {grouped.map(([groupKey, items]) => (
              <CommandGroup
                key={groupKey}
                heading={groupKey === "__default" ? undefined : groupKey}
              >
                {items.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <CommandItem
                      key={String(option.value)}
                      value={`${option.label} ${String(option.value)}`}
                      disabled={option.disabled}
                      onSelect={() => onSelect(option.value)}
                      className="cursor-pointer"
                    >
                      <Check
                        className={cn(
                          "size-4 transition-opacity",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden
                      />
                      <span className="flex-1 truncate">{option.label}</span>
                      {option.description ? (
                        <span className="ml-2 truncate text-[var(--fg-subtle)] text-[var(--text-2xs)]">
                          {option.description}
                        </span>
                      ) : null}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export const SearchableCombobox = forwardRef(SearchableComboboxInner) as <
  T extends string = string,
>(
  props: SearchableComboboxProps<T> & { ref?: React.Ref<HTMLButtonElement> },
) => React.ReactElement;
