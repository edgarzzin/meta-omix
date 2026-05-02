import { Check, Minus } from "lucide-react";

import { cn } from "@/lib/utils";

export interface MetadataItem {
  field: string;
  label: string;
  present: boolean;
}

export interface MetadataQualityChecklistProps {
  items: MetadataItem[];
  className?: string;
}

export function MetadataQualityChecklist({ items, className }: MetadataQualityChecklistProps) {
  const present = items.filter((it) => it.present).length;
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-baseline justify-between">
        <h4 className="text-[var(--text-sm)] font-semibold text-[var(--fg-default)]">
          Metadata quality
        </h4>
        <span className="font-mono text-[var(--text-sm)] tabular-nums text-[var(--fg-muted)]">
          {present}/{items.length}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
        {items.map((it) => (
          <li key={it.field} className="flex items-center gap-2 text-[var(--text-sm)]">
            {it.present ? (
              <Check className="size-4 text-[var(--green-500)]" aria-hidden />
            ) : (
              <Minus className="size-4 text-[var(--fg-disabled)]" aria-hidden />
            )}
            <span className={cn(it.present ? "text-[var(--fg-default)]" : "text-[var(--fg-muted)]")}>
              {it.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
