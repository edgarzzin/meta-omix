"use client";

import { Suspense, lazy, useMemo } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { buildGraph, layoutGraph, parseSnakefile } from "@/lib/snakefile-parser";

const ReactFlowImpl = lazy(() => import("./dag-viewer-impl"));

export interface DagViewerProps {
  /** Raw `Snakefile` content. */
  snakefile: string;
  /** Pipeline kind ("rnaseq", "scrna", "microbiome"). */
  kind: string;
  className?: string;
}

/**
 * DagViewer — interactive Snakemake DAG.
 *
 * The actual React Flow canvas lives in `dag-viewer-impl.tsx` and is loaded
 * lazily so it never enters the entry chunk (FE-GAP-080 budget). This file is
 * a thin shell that does the parsing + layout (cheap) before suspending into
 * the lazy implementation.
 */
export function DagViewer({ snakefile, kind, className }: DagViewerProps) {
  const graph = useMemo(() => buildGraph(parseSnakefile(snakefile)), [snakefile]);
  const positions = useMemo(() => layoutGraph(graph), [graph]);

  if (graph.nodes.length === 0) {
    return (
      <div className="card-shell p-6 text-center text-[var(--fg-muted)] text-[var(--text-sm)]">
        No rules detected in this Snakefile.
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className={className}>
          <Skeleton className="h-[480px] w-full" />
        </div>
      }
    >
      <ReactFlowImpl graph={graph} positions={positions} kind={kind} className={className} />
    </Suspense>
  );
}
