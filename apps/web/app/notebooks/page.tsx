"use client";

import { useQuery } from "@tanstack/react-query";
import { DownloadIcon, ExternalLinkIcon, NotebookIcon, SearchIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";
import { Suspense, useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiError } from "@/lib/api-client";
import type { NotebookListItem } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const KIND_OPTIONS = [
  { value: "", label: "All kinds" },
  { value: "de", label: "DE" },
  { value: "qc", label: "QC" },
  { value: "scrna", label: "scRNA" },
  { value: "microbiome", label: "Microbiome" },
  { value: "generic", label: "Generic" },
] as const;

export default function NotebooksPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <NotebooksPageInner />
    </Suspense>
  );
}

function NotebooksPageInner() {
  // FE-GAP-042 — kind + free-text filter via URL state.
  const [kind, setKind] = useQueryState("kind", parseAsString.withDefault(""));
  const [query, setQuery] = useQueryState("q", parseAsString.withDefault(""));

  const notebooks = useQuery<{
    items: NotebookListItem[];
    meta: { total: number; total_pages: number };
  }>({
    queryKey: ["notebooks", kind || "all"],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("page_size", "100");
      if (kind) params.set("kind", kind);
      return apiClient.get(`/notebooks?${params.toString()}`);
    },
  });

  const filtered = useMemo(() => {
    const items = notebooks.data?.items ?? [];
    if (!query.trim()) return items;
    const q = query.trim().toLowerCase();
    return items.filter((nb) => nb.title.toLowerCase().includes(q));
  }, [notebooks.data, query]);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="space-y-1">
          <h1 className="text-[var(--text-2xl)] font-semibold tracking-[var(--tracking-tight)]">
            Notebooks
          </h1>
          <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
            Auto-generated Jupyter starters for each dataset. Open in Jupyter or download as `.ipynb`.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-64">
            <SearchIcon
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[var(--fg-tertiary)]"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value || null)}
              placeholder="Search by title…"
              className="pl-8"
              aria-label="Search notebooks"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {KIND_OPTIONS.map((opt) => {
              const isActive = (kind || "") === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKind(opt.value || null)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[var(--radius-full)] border px-2.5 py-1 text-[var(--text-xs)] transition-colors",
                    isActive
                      ? "border-[var(--accent-default)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-default)] text-[var(--fg-secondary)] hover:bg-[var(--bg-subtle)]",
                  )}
                  aria-pressed={isActive}
                >
                  {opt.label}
                  {isActive && opt.value ? <XIcon className="size-3" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {notebooks.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : notebooks.error ? (
        <ErrorState
          title="Couldn't load notebooks"
          description={(notebooks.error as ApiError).message}
          onRetry={() => notebooks.refetch()}
        />
      ) : !notebooks.data || filtered.length === 0 ? (
        <EmptyState
          illustration={<NotebookIcon className="size-10" />}
          title={query || kind ? "No notebooks match" : "No notebooks yet"}
          description={
            query || kind
              ? "Try clearing filters or search by a different title."
              : "Notebooks are created on demand from a dataset's Analyses tab."
          }
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((nb) => (
            <li
              key={nb.id}
              className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[var(--text-md)] font-semibold">{nb.title}</h3>
                <div className="inline-flex items-center gap-2">
                  <Badge variant="accent">{nb.kind}</Badge>
                  <Badge variant="neutral">{nb.cell_count} cells</Badge>
                  <span className="text-[var(--text-xs)] text-[var(--fg-muted)]">
                    {new Date(nb.created_at).toLocaleString()}
                  </span>
                </div>
              </div>
              {nb.preview_cell_source ? (
                <pre className="mt-2 max-h-32 overflow-auto rounded-[var(--radius-sm)] bg-[var(--bg-subtle)] p-2 font-mono text-[var(--text-xs)]">
                  {nb.preview_cell_source}
                </pre>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  iconLeft={<DownloadIcon className="size-3.5" />}
                >
                  <a
                    href={`/api/v1/notebooks/${nb.id}/download`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Download .ipynb
                  </a>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  iconLeft={<ExternalLinkIcon className="size-3.5" />}
                >
                  <Link href={`/dataset/${nb.dataset_id}`}>Open dataset</Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
