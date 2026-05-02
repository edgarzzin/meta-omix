"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import { type ComponentPropsWithoutRef, type ElementRef, forwardRef, useMemo } from "react";

import { cn } from "@/lib/utils";

export interface RangeSliderProps
  extends Omit<
    ComponentPropsWithoutRef<typeof SliderPrimitive.Root>,
    "children" | "defaultValue" | "value" | "onValueChange" | "onValueCommit"
  > {
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (next: [number, number]) => void;
  onValueCommit?: (next: [number, number]) => void;
  formatValue?: (n: number) => string;
  min?: number;
  max?: number;
  step?: number;
  ariaLabelMin?: string;
  ariaLabelMax?: string;
  showValueLabels?: boolean;
}

/**
 * RangeSlider — dual-handle range input.
 *
 * Built on Radix Slider with two thumbs. Used in /search facets for
 * sample/year/score/citations ranges.
 */
export const RangeSlider = forwardRef<ElementRef<typeof SliderPrimitive.Root>, RangeSliderProps>(
  (
    {
      className,
      min = 0,
      max = 100,
      step = 1,
      value,
      defaultValue,
      onValueChange,
      onValueCommit,
      formatValue,
      ariaLabelMin = "Minimum",
      ariaLabelMax = "Maximum",
      showValueLabels = true,
      ...props
    },
    ref,
  ) => {
    const formatter = useMemo(() => formatValue ?? ((n: number) => String(n)), [formatValue]);
    const resolved = value ?? defaultValue ?? [min, max];
    return (
      <div className={cn("flex flex-col gap-2", className)}>
        <SliderPrimitive.Root
          ref={ref}
          min={min}
          max={max}
          step={step}
          value={value as number[] | undefined}
          defaultValue={defaultValue as number[] | undefined}
          onValueChange={(next) => onValueChange?.([next[0] ?? min, next[1] ?? max])}
          onValueCommit={(next) => onValueCommit?.([next[0] ?? min, next[1] ?? max])}
          minStepsBetweenThumbs={0}
          className={cn(
            "relative flex h-5 w-full touch-none select-none items-center",
            "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
          )}
          {...props}
        >
          <SliderPrimitive.Track className="relative h-1 grow overflow-hidden rounded-full bg-[var(--score-track)]">
            <SliderPrimitive.Range className="absolute h-full bg-[var(--accent-default)]" />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            aria-label={ariaLabelMin}
            className={cn(
              "block size-4 rounded-full border-2 border-[var(--accent-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-subtle)] transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]",
              "hover:border-[var(--accent-hover)] data-[state=active]:border-[var(--accent-pressed)]",
            )}
          />
          <SliderPrimitive.Thumb
            aria-label={ariaLabelMax}
            className={cn(
              "block size-4 rounded-full border-2 border-[var(--accent-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-subtle)] transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)]",
              "hover:border-[var(--accent-hover)] data-[state=active]:border-[var(--accent-pressed)]",
            )}
          />
        </SliderPrimitive.Root>
        {showValueLabels && (
          <div className="flex items-center justify-between text-[var(--fg-muted)] text-[var(--text-2xs)] tabular-nums">
            <span aria-hidden>{formatter(resolved[0])}</span>
            <span aria-hidden>{formatter(resolved[1])}</span>
          </div>
        )}
      </div>
    );
  },
);
RangeSlider.displayName = "RangeSlider";
