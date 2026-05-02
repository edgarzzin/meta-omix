"use client";

import { Suspense, lazy, useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const PaperGraphImpl = lazy(() => import("./paper-graph-impl"));

export interface PaperNode {
  id: string;
  pmid: string;
  title: string;
  year: number | null;
  citations: number;
  relation: "generated" | "reused" | "mentions";
}

export interface DatasetNode {
  id: string;
  label: string;
  category: string;
}

export interface PaperGraphProps {
  dataset: DatasetNode;
  papers: PaperNode[];
  className?: string;
}

/**
 * PaperGraph — interactive citation network around a dataset.
 *
 * Built on React Flow (lazy-loaded so it never enters the entry bundle —
 * see `FE-GAP-080`). Year and relation filters live above the canvas; the
 * canvas itself supports pan/zoom, mini-map, and per-node hover.
 *
 * The component is exported here as a thin shell so the public API stays
 * stable. Internal layout + React-Flow wiring live in
 * `paper-graph-impl.tsx`.
 */
export function PaperGraph({ dataset, papers, className }: PaperGraphProps) {
  const years = papers.map((p) => p.year).filter((y): y is number => !!y);
  const minYear = years.length ? Math.min(...years) : 2000;
  const maxYear = years.length ? Math.max(...years) : new Date().getFullYear();

  const [yearFilter, setYearFilter] = useState<[number, number]>([minYear, maxYear]);
  const [relationFilter, setRelationFilter] = useState<"all" | PaperNode["relation"]>("all");

  const filtered = useMemo(() => {
    return papers.filter((p) => {
      if (relationFilter !== "all" && p.relation !== relationFilter) return false;
      if (p.year != null && (p.year < yearFilter[0] || p.year > yearFilter[1])) return false;
      return true;
    });
  }, [papers, yearFilter, relationFilter]);

  return (
    <div
      className={cn(
        "rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-4",
        className,
      )}
    >
      <div className="mb-3 flex flex-wrap items-center gap-3 text-[var(--text-xs)]">
        <span className="overline">Filter</span>
        <label className="flex items-center gap-1">
          Year
          <input
            type="number"
            value={yearFilter[0]}
            min={minYear}
            max={maxYear}
            onChange={(e) =>
              setYearFilter([Number.parseInt(e.target.value, 10) || minYear, yearFilter[1]])
            }
            className="h-6 w-16 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-1 tabular-nums"
            aria-label="Filter from year"
          />
          <span className="text-[var(--fg-tertiary)]">–</span>
          <input
            type="number"
            value={yearFilter[1]}
            min={minYear}
            max={maxYear}
            onChange={(e) =>
              setYearFilter([yearFilter[0], Number.parseInt(e.target.value, 10) || maxYear])
            }
            className="h-6 w-16 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-1 tabular-nums"
            aria-label="Filter to year"
          />
        </label>
        <label className="flex items-center gap-1">
          Relation
          <select
            value={relationFilter}
            onChange={(e) => setRelationFilter(e.target.value as typeof relationFilter)}
            className="h-6 rounded-[var(--radius-xs)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-1 text-[var(--text-2xs)]"
            aria-label="Filter by relation"
          >
            <option value="all">All</option>
            <option value="generated">Generated</option>
            <option value="reused">Reused</option>
            <option value="mentions">Mentions</option>
          </select>
        </label>
        <span className="ml-auto text-[var(--fg-tertiary)]">
          {filtered.length} / {papers.length} papers
        </span>
      </div>
      <Suspense fallback={<Skeleton className="h-[420px] w-full" />}>
        <PaperGraphImpl dataset={dataset} papers={filtered} />
      </Suspense>

      {/* SR-only fallback (FE-A11Y) — keeps the data accessible if React Flow
          fails to render under prefers-reduced-motion or noscript. */}
      <table className="sr-only" aria-label="Paper graph data">
        <caption>Papers around dataset {dataset.label}</caption>
        <thead>
          <tr>
            <th>Title</th>
            <th>PMID</th>
            <th>Year</th>
            <th>Citations</th>
            <th>Relation</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((p) => (
            <tr key={p.id}>
              <td>{p.title}</td>
              <td>{p.pmid}</td>
              <td>{p.year ?? ""}</td>
              <td>{p.citations}</td>
              <td>{p.relation}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
