"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { LayoutGridIcon, RowsIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  useQueryState,
} from "nuqs";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { DatasetCard, DatasetCardSkeleton } from "@/components/scientific/dataset-card";
import { ScoreBadge } from "@/components/scientific/score-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { MultiSelect, type MultiSelectOption } from "@/components/ui/multi-select";
import { RangeSlider } from "@/components/ui/range-slider";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { apiClient } from "@/lib/api-client";
import { cn, formatNumber, scoreBand } from "@/lib/utils";

type ViewMode = "grid" | "table";
const VIEW_MODE_STORAGE_KEY = "metaomix.search.view";
const VIRTUALIZATION_THRESHOLD = 200; // FE-GAP-081

interface DatasetItem {
  id: string;
  source: string;
  external_id: string;
  stable_id: string;
  title: string;
  summary_excerpt: string | null;
  organism: string | null;
  disease: string | null;
  disease_category: string | null;
  tissue: string | null;
  data_type: string | null;
  year: number | null;
  sample_count: number;
  citations_count: number;
  opportunity_score: number | null;
  difficulty_score: number | null;
  why_interesting: string | null;
  tags: string[];
}

interface FacetValue {
  value: string;
  count: number;
}

interface SearchResponse {
  items: DatasetItem[];
  meta: { page: number; page_size: number; total: number; total_pages: number };
  facets: { field: string; values: FacetValue[] }[];
  used_semantic: boolean;
  elapsed_ms: number;
}

const csv = parseAsArrayOf(parseAsString, ",");

export function SearchView({ fallback }: { fallback: ReactNode }) {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [page, setPage] = useQueryState("page", parseAsInteger.withDefault(1));
  const [diseases, setDiseases] = useQueryState("diseases", csv.withDefault([]));
  const [organisms, setOrganisms] = useQueryState("organisms", csv.withDefault([]));
  const [dataTypes, setDataTypes] = useQueryState("data_types", csv.withDefault([]));
  const [sources, setSources] = useQueryState("sources", csv.withDefault([]));
  const [tissues, setTissues] = useQueryState("tissues", csv.withDefault([]));
  const [minSamples, setMinSamples] = useQueryState("min_samples", parseAsInteger);
  const [maxSamples, setMaxSamples] = useQueryState("max_samples", parseAsInteger);
  const [minYear, setMinYear] = useQueryState("min_year", parseAsInteger);
  const [maxYear, setMaxYear] = useQueryState("max_year", parseAsInteger);
  const [minScore, setMinScore] = useQueryState("min_score", parseAsInteger);
  const [maxScore, setMaxScore] = useQueryState("max_score", parseAsInteger);
  const [minCit, setMinCit] = useQueryState("min_cit", parseAsInteger);
  const [maxCit, setMaxCit] = useQueryState("max_cit", parseAsInteger);
  const [requiresRaw, setRequiresRaw] = useQueryState(
    "requires_raw",
    parseAsBoolean,
  );

  const body = useMemo(
    () => ({
      q: q || undefined,
      semantic: true,
      diseases: diseases.length ? diseases : undefined,
      organisms: organisms.length ? organisms : undefined,
      tissues: tissues.length ? tissues : undefined,
      data_types: dataTypes.length ? dataTypes : undefined,
      sources: sources.length ? sources : undefined,
      samples:
        minSamples != null || maxSamples != null
          ? { min: minSamples ?? undefined, max: maxSamples ?? undefined }
          : undefined,
      year:
        minYear != null || maxYear != null
          ? { min: minYear ?? undefined, max: maxYear ?? undefined }
          : undefined,
      opportunity_score:
        minScore != null || maxScore != null
          ? { min: minScore ?? undefined, max: maxScore ?? undefined }
          : undefined,
      citations:
        minCit != null || maxCit != null
          ? { min: minCit ?? undefined, max: maxCit ?? undefined }
          : undefined,
      requires_raw: requiresRaw ?? undefined,
      sort_by: "opportunity_score",
      sort_order: "desc",
      page,
      page_size: 20,
    }),
    [
      q,
      diseases,
      organisms,
      tissues,
      dataTypes,
      sources,
      minSamples,
      maxSamples,
      minYear,
      maxYear,
      minScore,
      maxScore,
      minCit,
      maxCit,
      requiresRaw,
      page,
    ],
  );

  const hasFilters =
    q.length > 0 ||
    diseases.length > 0 ||
    organisms.length > 0 ||
    dataTypes.length > 0 ||
    sources.length > 0 ||
    tissues.length > 0 ||
    minSamples != null ||
    maxSamples != null ||
    minYear != null ||
    maxYear != null ||
    minScore != null ||
    maxScore != null ||
    minCit != null ||
    maxCit != null ||
    requiresRaw === true;

  // FE-GAP-023 — useInfiniteQuery for seamless pagination.
  const {
    data: infData,
    isLoading,
    isError,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<SearchResponse, Error, { pages: SearchResponse[] }, readonly unknown[], number>({
    queryKey: ["search-inf", body],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      apiClient.post<SearchResponse>("/search", { ...body, page: pageParam }),
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.total_pages ? lastPage.meta.page + 1 : undefined,
    enabled: hasFilters,
    staleTime: 30_000,
  });
  const data: SearchResponse | undefined = infData?.pages[0]
    ? {
        ...infData.pages[0],
        items: infData.pages.flatMap((p) => p.items),
      }
    : undefined;

  const resetFilters = () => {
    setQ("");
    setPage(1);
    setDiseases([]);
    setOrganisms([]);
    setDataTypes([]);
    setSources([]);
    setTissues([]);
    setMinSamples(null);
    setMaxSamples(null);
    setMinYear(null);
    setMaxYear(null);
    setMinScore(null);
    setMaxScore(null);
    setMinCit(null);
    setMaxCit(null);
    setRequiresRaw(null);
  };

  if (!hasFilters) {
    return (
      <>
        <SearchControls q={q} setQ={(v) => setQ(v)} />
        {fallback}
      </>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="hidden space-y-4 lg:block">
        <FilterPanel
          facets={data?.facets ?? []}
          state={{
            diseases,
            organisms,
            dataTypes,
            sources,
            tissues,
            minSamples,
            maxSamples,
            minYear,
            maxYear,
            minScore,
            maxScore,
            minCit,
            maxCit,
            requiresRaw,
          }}
          actions={{
            setDiseases,
            setOrganisms,
            setDataTypes,
            setSources,
            setTissues,
            setMinSamples,
            setMaxSamples,
            setMinYear,
            setMaxYear,
            setMinScore,
            setMaxScore,
            setMinCit,
            setMaxCit,
            setRequiresRaw,
          }}
          onReset={resetFilters}
        />
      </aside>

      <section className="space-y-4">
        <SearchControls
          q={q}
          setQ={(v) => {
            setQ(v);
            setPage(1);
          }}
        />

        <ActiveFiltersChips
          chips={buildChips({
            q,
            diseases,
            organisms,
            dataTypes,
            sources,
            tissues,
            minSamples,
            maxSamples,
            minYear,
            maxYear,
            minScore,
            maxScore,
            minCit,
            maxCit,
            requiresRaw,
          })}
          onRemove={(chip) => {
            const [kind, value] = chip.key.split(":") as [string, string | undefined];
            const filterOut = (arr: string[]) =>
              value ? arr.filter((x) => x !== value) : arr;
            switch (kind) {
              case "q":
                setQ("");
                break;
              case "disease":
                setDiseases(filterOut(diseases));
                break;
              case "organism":
                setOrganisms(filterOut(organisms));
                break;
              case "data_type":
                setDataTypes(filterOut(dataTypes));
                break;
              case "source":
                setSources(filterOut(sources));
                break;
              case "tissue":
                setTissues(filterOut(tissues));
                break;
              case "min_samples":
                setMinSamples(null);
                break;
              case "max_samples":
                setMaxSamples(null);
                break;
              case "min_year":
                setMinYear(null);
                break;
              case "max_year":
                setMaxYear(null);
                break;
              case "min_score":
                setMinScore(null);
                break;
              case "max_score":
                setMaxScore(null);
                break;
              case "min_cit":
                setMinCit(null);
                break;
              case "max_cit":
                setMaxCit(null);
                break;
              case "requires_raw":
                setRequiresRaw(null);
                break;
            }
          }}
          onReset={resetFilters}
        />

        {isError ? (
          <ErrorState
            title="Search failed"
            description="The API returned an error. Verify the backend is running."
            onRetry={() => refetch()}
          />
        ) : null}

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-4 w-48" />
            {Array.from({ length: 5 }, (_, i) => (
              <DatasetCardSkeleton key={i} />
            ))}
          </div>
        ) : null}

        {data ? (
          <SearchResults
            data={data}
            fetchNextPage={fetchNextPage}
            hasNextPage={!!hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
          />
        ) : null}
      </section>
    </div>
  );
}

function SearchControls({ q, setQ }: { q: string; setQ: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <Input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search datasets…"
        className="h-10"
      />
    </div>
  );
}

interface FilterState {
  diseases: string[];
  organisms: string[];
  dataTypes: string[];
  sources: string[];
  tissues: string[];
  minSamples: number | null;
  maxSamples: number | null;
  minYear: number | null;
  maxYear: number | null;
  minScore: number | null;
  maxScore: number | null;
  minCit: number | null;
  maxCit: number | null;
  requiresRaw: boolean | null;
}

interface FilterActions {
  setDiseases: (v: string[]) => void;
  setOrganisms: (v: string[]) => void;
  setDataTypes: (v: string[]) => void;
  setSources: (v: string[]) => void;
  setTissues: (v: string[]) => void;
  setMinSamples: (v: number | null) => void;
  setMaxSamples: (v: number | null) => void;
  setMinYear: (v: number | null) => void;
  setMaxYear: (v: number | null) => void;
  setMinScore: (v: number | null) => void;
  setMaxScore: (v: number | null) => void;
  setMinCit: (v: number | null) => void;
  setMaxCit: (v: number | null) => void;
  setRequiresRaw: (v: boolean | null) => void;
}

function SearchResults({
  data,
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
}: {
  data: SearchResponse;
  fetchNextPage: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
}) {
  // FE-GAP-021 — view mode (grid|table) persisted in localStorage with `g` shortcut.
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window === "undefined") return "grid";
    const stored = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return stored === "table" ? "table" : "grid";
  });
  const toggleView = useCallback(() => {
    setViewMode((prev) => {
      const next: ViewMode = prev === "grid" ? "table" : "grid";
      try {
        window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
      } catch {
        // ignore quota / private mode failures
      }
      return next;
    });
  }, []);

  // FE-GAP-022 — j/k navigation; selectedIndex is 0..items.length-1, -1 means none.
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const router = useRouter();
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "g") {
        event.preventDefault();
        toggleView();
        return;
      }
      if (event.key === "j") {
        event.preventDefault();
        setSelectedIndex((idx) => Math.min(data.items.length - 1, idx < 0 ? 0 : idx + 1));
        return;
      }
      if (event.key === "k") {
        event.preventDefault();
        setSelectedIndex((idx) => Math.max(0, idx < 0 ? 0 : idx - 1));
        return;
      }
      if (event.key === "Enter" && selectedIndex >= 0) {
        const item = data.items[selectedIndex];
        if (item) {
          event.preventDefault();
          router.push(`/dataset/${item.id}`);
        }
        return;
      }
      if (event.key === "Escape" && selectedIndex >= 0) {
        event.preventDefault();
        setSelectedIndex(-1);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [data.items, selectedIndex, toggleView, router]);

  // FE-GAP-020 — hover preview pane (3rd column, 360px). Hover-in 400ms,
  // hover-out 200ms via timer.
  const [hovered, setHovered] = useState<DatasetItem | null>(null);
  const enterTimer = useRef<number | null>(null);
  const leaveTimer = useRef<number | null>(null);
  const onItemEnter = useCallback((item: DatasetItem) => {
    if (leaveTimer.current) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    if (enterTimer.current) window.clearTimeout(enterTimer.current);
    enterTimer.current = window.setTimeout(() => setHovered(item), 400);
  }, []);
  const onItemLeave = useCallback(() => {
    if (enterTimer.current) {
      window.clearTimeout(enterTimer.current);
      enterTimer.current = null;
    }
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => setHovered(null), 200);
  }, []);
  useEffect(
    () => () => {
      if (enterTimer.current) window.clearTimeout(enterTimer.current);
      if (leaveTimer.current) window.clearTimeout(leaveTimer.current);
    },
    [],
  );
  // Highlight via j/k drives the preview too.
  const previewItem =
    selectedIndex >= 0 && data.items[selectedIndex] ? data.items[selectedIndex] : hovered;

  // FE-GAP-023 — IntersectionObserver sentinel for infinite scroll.
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[var(--text-xs)] text-[var(--fg-muted)]">
          <span>
            {data.meta.total.toLocaleString()} dataset
            {data.meta.total === 1 ? "" : "s"} · {data.items.length} loaded
          </span>
          <span className="inline-flex items-center gap-2">
            <Badge variant={data.used_semantic ? "ai" : "neutral"}>
              {data.used_semantic ? "Semantic" : "Lexical"}
            </Badge>
            <span>{data.elapsed_ms} ms</span>
            <ViewToggle mode={viewMode} onToggle={toggleView} />
          </span>
        </div>

        {viewMode === "grid" ? (
          <DatasetList
            items={data.items}
            selectedIndex={selectedIndex}
            onItemEnter={onItemEnter}
            onItemLeave={onItemLeave}
            onItemClick={(idx) => setSelectedIndex(idx)}
          />
        ) : (
          <DatasetTable
            items={data.items}
            selectedIndex={selectedIndex}
            onItemEnter={onItemEnter}
            onItemLeave={onItemLeave}
            onItemClick={(idx) => setSelectedIndex(idx)}
          />
        )}

        <div ref={sentinelRef} aria-hidden className="h-8" />
        {isFetchingNextPage ? (
          <div className="flex items-center justify-center py-2 text-[var(--text-xs)] text-[var(--fg-muted)]">
            Loading more…
          </div>
        ) : !hasNextPage && data.items.length >= data.meta.total ? (
          <p className="text-center text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
            End of results.
          </p>
        ) : null}
      </div>

      {/* FE-GAP-020 — hover preview pane */}
      <aside className="hidden xl:block">
        <HoverPreviewPane item={previewItem} />
      </aside>
    </div>
  );
}

function ViewToggle({ mode, onToggle }: { mode: ViewMode; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={`Switch to ${mode === "grid" ? "table" : "grid"} (g)`}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-2 text-[var(--text-2xs)] text-[var(--fg-muted)] transition-colors",
        "hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]",
      )}
    >
      {mode === "grid" ? (
        <>
          <RowsIcon className="size-3.5" aria-hidden /> Table
        </>
      ) : (
        <>
          <LayoutGridIcon className="size-3.5" aria-hidden /> Grid
        </>
      )}
      <kbd className="ml-1 rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] px-1 font-mono">g</kbd>
    </button>
  );
}

function DatasetList({
  items,
  selectedIndex,
  onItemEnter,
  onItemLeave,
  onItemClick,
}: {
  items: DatasetItem[];
  selectedIndex: number;
  onItemEnter: (item: DatasetItem) => void;
  onItemLeave: () => void;
  onItemClick: (idx: number) => void;
}) {
  // FE-GAP-081 — virtualize when list exceeds threshold.
  const parentRef = useRef<HTMLDivElement | null>(null);
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 168,
    overscan: 6,
    enabled: items.length > VIRTUALIZATION_THRESHOLD,
  });

  if (items.length > VIRTUALIZATION_THRESHOLD) {
    return (
      <div
        ref={parentRef}
        className="max-h-[calc(100vh-220px)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]"
      >
        <div style={{ height: virtual.getTotalSize(), position: "relative" }}>
          {virtual.getVirtualItems().map((vi) => {
            const item = items[vi.index];
            if (!item) return null;
            return (
              <div
                key={item.id}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  transform: `translateY(${vi.start}px)`,
                  padding: "6px 0",
                }}
              >
                <DatasetRowAware
                  item={item}
                  isSelected={selectedIndex === vi.index}
                  onEnter={() => onItemEnter(item)}
                  onLeave={onItemLeave}
                  onClick={() => onItemClick(vi.index)}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => (
        <DatasetRowAware
          key={item.id}
          item={item}
          isSelected={selectedIndex === idx}
          onEnter={() => onItemEnter(item)}
          onLeave={onItemLeave}
          onClick={() => onItemClick(idx)}
        />
      ))}
    </div>
  );
}

function DatasetTable({
  items,
  selectedIndex,
  onItemEnter,
  onItemLeave,
  onItemClick,
}: {
  items: DatasetItem[];
  selectedIndex: number;
  onItemEnter: (item: DatasetItem) => void;
  onItemLeave: () => void;
  onItemClick: (idx: number) => void;
}) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)]">
      <table className="w-full text-[var(--text-xs)]">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
          <tr>
            <th className="px-2 py-2 text-right font-medium">Score</th>
            <th className="px-2 py-2 text-left font-medium">Accession</th>
            <th className="px-2 py-2 text-left font-medium">Title</th>
            <th className="px-2 py-2 text-left font-medium">Disease</th>
            <th className="px-2 py-2 text-right font-medium">Samples</th>
            <th className="px-2 py-2 text-right font-medium">Year</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const isSelected = selectedIndex === idx;
            return (
              <tr
                key={item.id}
                onMouseEnter={() => onItemEnter(item)}
                onMouseLeave={onItemLeave}
                onClick={() => onItemClick(idx)}
                className={cn(
                  "cursor-pointer border-b border-[var(--border-subtle)] last:border-b-0 transition-colors",
                  isSelected
                    ? "bg-[var(--accent-soft-bg)]"
                    : "hover:bg-[var(--bg-subtle)]/60",
                )}
                aria-selected={isSelected}
              >
                <td className="px-2 py-2 text-right tabular-nums">
                  <ScoreBadge value={item.opportunity_score} size="sm" />
                </td>
                <td className="px-2 py-2 font-mono text-[var(--fg-muted)]">
                  {item.source}:{item.external_id}
                </td>
                <td className="px-2 py-2 truncate max-w-md">
                  <Link
                    href={`/dataset/${item.id}`}
                    className="hover:text-[var(--accent-default)]"
                  >
                    {item.title}
                  </Link>
                </td>
                <td className="px-2 py-2 truncate max-w-[16ch]">
                  {item.disease ?? "—"}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {formatNumber(item.sample_count)}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">
                  {item.year ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function HoverPreviewPane({ item }: { item: DatasetItem | null }) {
  if (!item) {
    return (
      <div className="card-shell sticky top-4 p-4 text-[var(--text-xs)] text-[var(--fg-muted)]">
        Hover or select a dataset to preview.
      </div>
    );
  }
  const band = scoreBand(item.opportunity_score);
  return (
    <div className="card-shell sticky top-4 space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <code className="font-mono text-[var(--text-2xs)] tracking-[var(--tracking-wide)] text-[var(--fg-muted)]">
          {item.source}:{item.external_id}
        </code>
        <ScoreBadge value={item.opportunity_score} size="md" />
      </div>
      <h3 className="text-[var(--text-md)] font-semibold leading-tight tracking-[var(--tracking-tight)]">
        <Link href={`/dataset/${item.id}`} className="hover:text-[var(--accent-default)]">
          {item.title}
        </Link>
      </h3>
      {item.summary_excerpt ? (
        <p className="text-[var(--text-xs)] leading-snug text-[var(--fg-secondary)]">
          {item.summary_excerpt}
        </p>
      ) : null}
      <dl className="grid grid-cols-2 gap-2 text-[var(--text-2xs)]">
        <div>
          <dt className="text-[var(--fg-tertiary)]">Samples</dt>
          <dd className="tabular-nums">{formatNumber(item.sample_count)}</dd>
        </div>
        <div>
          <dt className="text-[var(--fg-tertiary)]">Citations</dt>
          <dd className="tabular-nums">{formatNumber(item.citations_count)}</dd>
        </div>
        {item.year ? (
          <div>
            <dt className="text-[var(--fg-tertiary)]">Year</dt>
            <dd className="tabular-nums">{item.year}</dd>
          </div>
        ) : null}
        {item.organism ? (
          <div>
            <dt className="text-[var(--fg-tertiary)]">Organism</dt>
            <dd>{item.organism}</dd>
          </div>
        ) : null}
        {item.disease ? (
          <div className="col-span-2">
            <dt className="text-[var(--fg-tertiary)]">Disease</dt>
            <dd>{item.disease}</dd>
          </div>
        ) : null}
      </dl>
      {item.why_interesting ? (
        <p className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-[var(--text-2xs)] leading-snug text-[var(--fg-secondary)]">
          <span className="overline mb-1 block">Why interesting</span>
          {item.why_interesting}
        </p>
      ) : null}
      <p className="text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
        Score band:{" "}
        <span className={cn(
          "font-medium",
          band === "high" && "text-[var(--score-high)]",
          band === "mid" && "text-[var(--score-mid)]",
          band === "low" && "text-[var(--score-low)]",
        )}>
          {band}
        </span>
      </p>
    </div>
  );
}

function DatasetRowAware({
  item,
  isSelected,
  onEnter,
  onLeave,
  onClick,
}: {
  item: DatasetItem;
  isSelected: boolean;
  onEnter: () => void;
  onLeave: () => void;
  onClick: () => void;
}) {
  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onClick={onClick}
      data-selected={isSelected || undefined}
      className={cn(
        "rounded-[var(--radius-md)] transition-shadow",
        isSelected && "ring-2 ring-[var(--border-focus)]",
      )}
    >
      <DatasetRow item={item} />
    </div>
  );
}

function DatasetRow({ item }: { item: DatasetItem }) {
  const router = useRouter();
  const handleSave = useCallback(() => {
    // FE-GAP-014 — defer to /collections (full save flow lives there). The
    // optimistic mutation hook lives in lib/queries.ts; the simplest UX is to
    // bounce to the dataset detail where the Save action is wired up.
    router.push(`/dataset/${item.id}?action=save`);
  }, [router, item.id]);
  const handleCompare = useCallback(() => {
    router.push(`/compare?ids=${item.id}`);
  }, [router, item.id]);
  const handleGenerateReport = useCallback(() => {
    router.push(`/dataset/${item.id}?tab=narrative`);
  }, [router, item.id]);
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`${item.source}:${item.external_id}`);
      toast.success("Accession copied", { description: `${item.source}:${item.external_id}` });
    } catch (err) {
      toast.error("Copy failed", { description: String(err) });
    }
  }, [item.source, item.external_id]);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div data-testid={`dataset-row-${item.id}`}>
          <DatasetCard
            id={item.id}
            source={item.source}
            externalId={item.external_id}
            title={item.title}
            summaryExcerpt={item.summary_excerpt}
            organism={item.organism}
            disease={item.disease}
            diseaseCategory={item.disease_category}
            tissue={item.tissue}
            dataType={item.data_type}
            year={item.year}
            sampleCount={item.sample_count}
            citationsCount={item.citations_count}
            opportunityScore={item.opportunity_score}
            whyInteresting={item.why_interesting}
            tags={item.tags}
          />
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel>{item.source}:{item.external_id}</ContextMenuLabel>
        <ContextMenuItem onSelect={handleSave}>
          Save to collection
          <ContextMenuShortcut>S</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={handleCompare}>
          Compare
          <ContextMenuShortcut>C</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem onSelect={handleGenerateReport}>
          Generate report
          <ContextMenuShortcut>R</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={handleCopy}>Copy accession</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function FilterPanel({
  facets,
  state,
  actions,
  onReset,
}: {
  facets: { field: string; values: FacetValue[] }[];
  state: FilterState;
  actions: FilterActions;
  onReset: () => void;
}) {
  const facetMap = useMemo(
    () => Object.fromEntries(facets.map((f) => [f.field, f.values])),
    [facets],
  );
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[var(--text-sm)] font-semibold">Filters</h3>
        <Button variant="ghost" size="sm" onClick={onReset}>
          Reset
        </Button>
      </div>
      <FacetMultiSelect
        title="Source"
        values={facetMap.source ?? []}
        selected={state.sources}
        onChange={actions.setSources}
        placeholder="Any source"
      />
      <FacetMultiSelect
        title="Data type"
        values={facetMap.data_type ?? []}
        selected={state.dataTypes}
        onChange={actions.setDataTypes}
        placeholder="Any data type"
      />
      <FacetMultiSelect
        title="Organism"
        values={facetMap.organism ?? []}
        selected={state.organisms}
        onChange={actions.setOrganisms}
        placeholder="Any organism"
      />
      <FacetMultiSelect
        title="Disease"
        values={facetMap.disease ?? []}
        selected={state.diseases}
        onChange={actions.setDiseases}
        placeholder="Any disease"
      />
      <FacetMultiSelect
        title="Tissue"
        values={facetMap.tissue ?? []}
        selected={state.tissues}
        onChange={actions.setTissues}
        placeholder="Any tissue"
      />
      <RangeSliderGroup
        title="Sample count"
        min={state.minSamples}
        max={state.maxSamples}
        bounds={[0, 10000]}
        onChange={(lo, hi) => {
          actions.setMinSamples(lo === 0 ? null : lo);
          actions.setMaxSamples(hi === 10000 ? null : hi);
        }}
      />
      <RangeSliderGroup
        title="Year"
        min={state.minYear}
        max={state.maxYear}
        bounds={[1990, new Date().getFullYear()]}
        onChange={(lo, hi) => {
          actions.setMinYear(lo === 1990 ? null : lo);
          actions.setMaxYear(hi === new Date().getFullYear() ? null : hi);
        }}
      />
      <RangeSliderGroup
        title="Score"
        min={state.minScore}
        max={state.maxScore}
        bounds={[0, 100]}
        onChange={(lo, hi) => {
          actions.setMinScore(lo === 0 ? null : lo);
          actions.setMaxScore(hi === 100 ? null : hi);
        }}
        suffix="0–100"
      />
      <RangeSliderGroup
        title="Citations"
        min={state.minCit}
        max={state.maxCit}
        bounds={[0, 1000]}
        onChange={(lo, hi) => {
          actions.setMinCit(lo === 0 ? null : lo);
          actions.setMaxCit(hi === 1000 ? null : hi);
        }}
      />
      <label className="flex items-center gap-2 text-[var(--text-sm)] text-[var(--fg-default)]">
        <Checkbox
          checked={state.requiresRaw === true}
          onCheckedChange={(v) =>
            actions.setRequiresRaw(v === true ? true : null)
          }
        />
        Requires raw data
      </label>
    </div>
  );
}

function FacetMultiSelect({
  title,
  values,
  selected,
  onChange,
  placeholder,
}: {
  title: string;
  values: FacetValue[];
  selected: string[];
  onChange: (v: string[]) => void;
  placeholder: string;
}) {
  const options = useMemo<MultiSelectOption[]>(() => {
    const base: MultiSelectOption[] = values.map((v) => ({
      value: v.value,
      label: v.value,
      count: v.count,
    }));
    // FE-GAP-016 — keep already-selected values in the option list even when the
    // current facet response no longer includes them (e.g. after applying other
    // filters that hide this category).
    const existing = new Set(base.map((o) => o.value));
    for (const sel of selected) {
      if (!existing.has(sel)) base.push({ value: sel, label: sel });
    }
    return base;
  }, [values, selected]);

  if (options.length === 0 && selected.length === 0) return null;

  return (
    <fieldset className="space-y-1">
      <legend className="text-[var(--text-xs)] font-semibold uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
        {title}
      </legend>
      <MultiSelect
        options={options}
        value={selected}
        onValueChange={onChange}
        placeholder={placeholder}
        searchPlaceholder={`Search ${title.toLowerCase()}…`}
        ariaLabel={`${title} filter`}
      />
    </fieldset>
  );
}

function RangeSliderGroup({
  title,
  min,
  max,
  bounds,
  onChange,
  suffix,
}: {
  title: string;
  min: number | null;
  max: number | null;
  bounds: [number, number];
  onChange: (lo: number, hi: number) => void;
  suffix?: string;
}) {
  const [lo, hi] = bounds;
  const value: [number, number] = [min ?? lo, max ?? hi];
  return (
    <fieldset className="space-y-2">
      <legend className="text-[var(--text-xs)] font-semibold uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
        {title} {suffix ? <span className="font-normal lowercase">{suffix}</span> : null}
      </legend>
      <RangeSlider
        min={lo}
        max={hi}
        value={value}
        onValueChange={(next) => onChange(next[0], next[1])}
        ariaLabelMin={`${title} minimum`}
        ariaLabelMax={`${title} maximum`}
      />
    </fieldset>
  );
}

interface ChipDescriptor {
  key: string;
  label: string;
}

function buildChips(state: FilterState & { q: string }): ChipDescriptor[] {
  const chips: ChipDescriptor[] = [];
  if (state.q) chips.push({ key: "q", label: `q: ${state.q}` });
  for (const v of state.diseases) chips.push({ key: `disease:${v}`, label: v });
  for (const v of state.organisms) chips.push({ key: `organism:${v}`, label: v });
  for (const v of state.dataTypes) chips.push({ key: `data_type:${v}`, label: v });
  for (const v of state.sources) chips.push({ key: `source:${v}`, label: v });
  for (const v of state.tissues) chips.push({ key: `tissue:${v}`, label: v });
  if (state.minSamples != null) chips.push({ key: "min_samples", label: `≥ ${state.minSamples} samples` });
  if (state.maxSamples != null) chips.push({ key: "max_samples", label: `≤ ${state.maxSamples} samples` });
  if (state.minYear != null) chips.push({ key: "min_year", label: `≥ ${state.minYear}` });
  if (state.maxYear != null) chips.push({ key: "max_year", label: `≤ ${state.maxYear}` });
  if (state.minScore != null) chips.push({ key: "min_score", label: `score ≥ ${state.minScore}` });
  if (state.maxScore != null) chips.push({ key: "max_score", label: `score ≤ ${state.maxScore}` });
  if (state.minCit != null) chips.push({ key: "min_cit", label: `cit ≥ ${state.minCit}` });
  if (state.maxCit != null) chips.push({ key: "max_cit", label: `cit ≤ ${state.maxCit}` });
  if (state.requiresRaw === true) chips.push({ key: "requires_raw", label: "raw data only" });
  return chips;
}

function ActiveFiltersChips({
  chips,
  onRemove,
  onReset,
}: {
  chips: ChipDescriptor[];
  onRemove: (chip: ChipDescriptor) => void;
  onReset: () => void;
}) {
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={() => onRemove(c)}
          className="inline-flex items-center gap-1 rounded-[var(--radius-full)] bg-[var(--accent-soft-bg)] px-2 py-0.5 text-[var(--text-2xs)] text-[var(--accent-soft-fg)] hover:opacity-80"
          aria-label={`Remove filter ${c.label}`}
        >
          {c.label}
          <XIcon className="size-3" aria-hidden />
        </button>
      ))}
      <Button variant="ghost" size="sm" onClick={onReset}>
        Reset all
      </Button>
    </div>
  );
}
