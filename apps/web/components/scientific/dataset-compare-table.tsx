"use client";

import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { cn, formatNumber } from "@/lib/utils";

export interface CompareDataset {
  id: string;
  source: string;
  external_id: string;
  title: string;
  organism: string | null;
  disease: string | null;
  data_type: string | null;
  year: number | null;
  sample_count: number;
  citations_count: number;
  opportunity_score: number | null;
  difficulty_score: number | null;
  metadata_quality_score: number | null;
  underexploration_score: number | null;
}

export interface DatasetCompareTableProps {
  datasets: CompareDataset[];
  maxColumns?: number;
  className?: string;
}

interface RowDef {
  key: keyof CompareDataset;
  label: string;
  numeric: boolean;
  better?: "higher" | "lower";
  format?: (value: unknown) => string;
}

const ROWS: RowDef[] = [
  {
    key: "opportunity_score",
    label: "Opportunity score",
    numeric: true,
    better: "higher",
    format: (v) => (v == null ? "—" : Math.round(v as number).toString()),
  },
  {
    key: "difficulty_score",
    label: "Reanalysis difficulty",
    numeric: true,
    better: "lower",
    format: (v) => (v == null ? "—" : Math.round(v as number).toString()),
  },
  {
    key: "metadata_quality_score",
    label: "Metadata quality",
    numeric: true,
    better: "higher",
    format: (v) => (v == null ? "—" : Math.round(v as number).toString()),
  },
  {
    key: "underexploration_score",
    label: "Underexploration",
    numeric: true,
    better: "higher",
    format: (v) => (v == null ? "—" : Math.round(v as number).toString()),
  },
  {
    key: "sample_count",
    label: "Samples",
    numeric: true,
    better: "higher",
    format: (v) => formatNumber(v as number),
  },
  {
    key: "citations_count",
    label: "Citations",
    numeric: true,
    format: (v) => formatNumber(v as number),
  },
  {
    key: "year",
    label: "Year",
    numeric: true,
    format: (v) => (v == null ? "—" : String(v)),
  },
  {
    key: "data_type",
    label: "Data type",
    numeric: false,
    format: (v) => (v as string) ?? "—",
  },
  {
    key: "organism",
    label: "Organism",
    numeric: false,
    format: (v) => (v as string) ?? "—",
  },
  {
    key: "disease",
    label: "Disease",
    numeric: false,
    format: (v) => (v as string) ?? "—",
  },
];

export function DatasetCompareTable({
  datasets,
  maxColumns = 4,
  className,
}: DatasetCompareTableProps) {
  const cols = datasets.slice(0, maxColumns);
  const annotated = useMemo(() => {
    return ROWS.map((row) => {
      const values = cols.map((d) => d[row.key]);
      let bestIdx = -1;
      let worstIdx = -1;
      if (row.numeric && row.better) {
        const numeric = values.map((v) => (typeof v === "number" ? v : null));
        const valid = numeric.filter((v): v is number => v !== null);
        if (valid.length > 0) {
          const best = row.better === "higher" ? Math.max(...valid) : Math.min(...valid);
          const worst = row.better === "higher" ? Math.min(...valid) : Math.max(...valid);
          bestIdx = numeric.findIndex((v) => v === best);
          worstIdx = numeric.findIndex(
            (v, idx) => v === worst && idx !== bestIdx,
          );
        }
      }
      return { row, values, bestIdx, worstIdx };
    });
  }, [cols]);

  if (cols.length === 0) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-subtle)] p-8 text-center text-[var(--text-sm)] text-[var(--fg-muted)]">
        Select up to {maxColumns} datasets to compare side-by-side.
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)]",
        className,
      )}
    >
      <table className="w-full text-[var(--text-sm)]">
        <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] text-[var(--fg-default)]">
          <tr>
            <th className="px-3 py-3 text-left font-medium">Field</th>
            {cols.map((d) => (
              <th
                key={d.id}
                className="px-3 py-3 text-left align-bottom font-medium"
                scope="col"
              >
                <div className="flex flex-col gap-1">
                  <code className="font-mono text-[var(--text-2xs)] tracking-[var(--tracking-wide)] text-[var(--fg-muted)]">
                    {d.source}:{d.external_id}
                  </code>
                  <span className="line-clamp-2 leading-tight">{d.title}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {annotated.map(({ row, values, bestIdx, worstIdx }) => (
            <tr
              key={row.key}
              className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-subtle)]/50"
            >
              <td className="px-3 py-2 font-medium text-[var(--fg-muted)]">
                {row.label}
              </td>
              {values.map((v, idx) => {
                const isBest = idx === bestIdx && !!row.better;
                const isWorst = idx === worstIdx && !!row.better;
                const col = cols[idx];
                if (!col) return null;
                return (
                  <td
                    key={col.id + row.key}
                    className={cn(
                      "px-3 py-2 align-middle",
                      row.numeric ? "font-mono tabular-nums" : "",
                      isBest && "text-[var(--score-high)] font-semibold",
                      isWorst && "text-[var(--score-low)]",
                    )}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      {isBest ? (
                        <ArrowUpIcon className="size-3" aria-label="best" />
                      ) : isWorst ? (
                        <ArrowDownIcon className="size-3" aria-label="worst" />
                      ) : row.numeric ? (
                        <MinusIcon className="size-3 opacity-30" aria-hidden />
                      ) : null}
                      <span>{row.format ? row.format(v) : String(v)}</span>
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-3 py-2 text-[var(--text-xs)] text-[var(--fg-muted)]">
        <span>{cols.length} datasets compared</span>
        <div className="flex gap-2">
          <Badge variant="neutral">▲ best</Badge>
          <Badge variant="neutral">▼ worst</Badge>
        </div>
      </footer>
    </div>
  );
}
