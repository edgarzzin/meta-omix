"use client";

import { GitCompareIcon, XIcon } from "lucide-react";
import { parseAsArrayOf, parseAsString, useQueryState } from "nuqs";
import { Suspense, useEffect, useMemo, useState } from "react";

import { ScoreBadge } from "@/components/scientific/score-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  SearchableCombobox,
  type ComboboxOption,
} from "@/components/ui/searchable-combobox";
import { Skeleton } from "@/components/ui/skeleton";
import { useCompareDatasets } from "@/lib/queries";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { cn, formatNumber } from "@/lib/utils";

interface SearchHit {
  id: string;
  source: string;
  external_id: string;
  title: string;
  disease: string | null;
  data_type: string | null;
}

const ds_param = parseAsArrayOf(parseAsString, ",").withDefault([]);

export default function ComparePage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <CompareInner />
    </Suspense>
  );
}

function CompareInner() {
  const [ids, setIds] = useQueryState("ds", ds_param);
  const compare = useCompareDatasets();

  useEffect(() => {
    if (ids.length >= 2) {
      compare.mutate({ dataset_ids: ids });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join(",")]);

  const addId = (id: string) => {
    if (!ids.includes(id)) setIds([...ids, id]);
  };
  const removeId = (id: string) => setIds(ids.filter((x) => x !== id));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Dataset workspace</p>
          <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            <GitCompareIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
            Compare
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            Place 2–10 datasets side-by-side. Numerical rows highlight the best/worst per row.
          </p>
        </div>
        {ids.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => setIds([])}>
            Clear all
          </Button>
        ) : null}
      </header>

      <DatasetSlots ids={ids} onAdd={addId} onRemove={removeId} />

      {ids.length < 2 ? (
        <EmptyState
          illustration={<GitCompareIcon className="size-5" />}
          title="Add at least 2 datasets to compare"
          description="Start typing a query — the search index will suggest matches."
        />
      ) : compare.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : compare.data ? (
        <CompareTable data={compare.data} />
      ) : null}
    </div>
  );
}

function DatasetSlots({
  ids,
  onAdd,
  onRemove,
}: {
  ids: string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {ids.map((id) => (
        <SlotResolved key={id} id={id} onRemove={() => onRemove(id)} />
      ))}
      {ids.length < 10 ? <SlotPicker onAdd={onAdd} excluded={ids} /> : null}
    </div>
  );
}

function SlotResolved({ id, onRemove }: { id: string; onRemove: () => void }) {
  const q = useQuery<{ id: string; source: string; external_id: string; title: string; disease: string | null; opportunity_score: number | null }>({
    queryKey: ["dataset-slot", id],
    queryFn: () => apiClient.get(`/datasets/${id}`),
    staleTime: 5 * 60_000,
  });
  return (
    <div className="card-shell flex flex-col gap-2 p-3">
      <div className="flex items-start justify-between gap-2">
        {q.data ? (
          <div className="min-w-0">
            <p className="accession text-[var(--text-xs)]">
              {q.data.source}:{q.data.external_id}
            </p>
            <p className="line-clamp-2 text-[var(--text-sm)] font-medium">{q.data.title}</p>
          </div>
        ) : (
          <Skeleton className="h-8 w-full" />
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove from comparison"
          className="grid size-6 shrink-0 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]"
        >
          <XIcon className="size-3.5" strokeWidth={2} />
        </button>
      </div>
      {q.data?.opportunity_score != null ? (
        <div className="flex items-center gap-1.5">
          <ScoreBadge value={q.data.opportunity_score} />
          {q.data.disease ? (
            <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">{q.data.disease}</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SlotPicker({ onAdd, excluded }: { onAdd: (id: string) => void; excluded: string[] }) {
  const [q, setQ] = useState("");
  const search = useQuery<{ items: SearchHit[] }>({
    queryKey: ["compare-search", q.trim()],
    queryFn: () =>
      apiClient.post("/search", {
        q: q.trim(),
        semantic: true,
        page: 1,
        page_size: 12,
        sort_by: "opportunity_score",
        sort_order: "desc",
      }),
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  });

  const options = useMemo<ComboboxOption<string>[]>(() => {
    const items = search.data?.items ?? [];
    return items
      .filter((h) => !excluded.includes(h.id))
      .map((h) => ({
        value: h.id,
        label: h.title,
        description: `${h.source}:${h.external_id}${h.disease ? ` · ${h.disease}` : ""}`,
      }));
  }, [search.data, excluded]);

  // FE-GAP-017 — slot picker uses the shared SearchableCombobox primitive in
  // server-driven mode (filterClient=false). The combobox owns the typeahead UX
  // (cmdk + Radix Popover); this layer only feeds remote results.
  return (
    <div className="card-shell flex flex-col gap-2 p-3">
      <SearchableCombobox<string>
        options={options}
        value={null}
        onValueChange={(id) => {
          if (id) {
            onAdd(id);
            setQ("");
          }
        }}
        placeholder="Add dataset…"
        searchPlaceholder="Search by title or accession…"
        emptyText={
          q.trim().length < 2
            ? "Type at least 2 characters."
            : search.isLoading
              ? "Searching…"
              : "No results."
        }
        ariaLabel="Search dataset to add"
        filterClient={false}
        onSearchChange={setQ}
      />
    </div>
  );
}

interface CompareData {
  datasets: {
    dataset_id: string;
    title: string;
    source: string;
    external_id: string;
    opportunity_score: number | null;
    difficulty_score: number | null;
    sample_count: number;
    citations_count: number;
    organism: string | null;
    disease: string | null;
    data_type: string | null;
  }[];
  components: { key: string; label: string; weight: number; values: (number | null)[] }[];
}

function CompareTable({ data }: { data: CompareData }) {
  const cols = data.datasets;
  return (
    <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
      <table className="w-full text-[var(--text-sm)]">
        <thead className="sticky top-0 z-[var(--z-sticky)] bg-[var(--bg-subtle)]">
          <tr>
            <th
              className="sticky left-0 z-10 w-48 border-r border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-left font-medium text-[var(--fg-tertiary)]"
              scope="col"
            >
              Field
            </th>
            {cols.map((c) => (
              <th
                key={c.dataset_id}
                scope="col"
                className="border-r border-[var(--border-subtle)] px-3 py-2 text-left align-top last:border-r-0"
              >
                <div className="space-y-0.5">
                  <p className="accession text-[var(--text-2xs)]">
                    {c.source}:{c.external_id}
                  </p>
                  <p className="line-clamp-2 text-[var(--text-sm)] font-medium">{c.title}</p>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <SectionRow label="Identity" />
          <Row label="Organism" values={cols.map((c) => c.organism ?? "—")} />
          <Row label="Disease" values={cols.map((c) => c.disease ?? "—")} />
          <Row label="Data type" values={cols.map((c) => c.data_type ?? "—")} />

          <SectionRow label="Opportunity" />
          <NumericRow label="Opportunity score" values={cols.map((c) => c.opportunity_score)} higherBetter />
          <NumericRow label="Difficulty (lower better)" values={cols.map((c) => c.difficulty_score)} higherBetter={false} />

          <SectionRow label="Score components" />
          {data.components.map((comp) => (
            <NumericRow
              key={comp.key}
              label={`${comp.label} · w=${comp.weight.toFixed(2)}`}
              values={comp.values}
              higherBetter
            />
          ))}

          <SectionRow label="Volume" />
          <NumericRow label="Samples" values={cols.map((c) => c.sample_count)} higherBetter />
          <NumericRow label="Citations" values={cols.map((c) => c.citations_count)} higherBetter />
        </tbody>
      </table>
    </div>
  );
}

function SectionRow({ label }: { label: string }) {
  return (
    <tr>
      <td
        colSpan={20}
        className="sticky left-0 z-10 bg-[var(--bg-sunken)] px-3 py-1.5 text-[var(--text-2xs)] font-semibold uppercase tracking-[var(--tracking-caps)] text-[var(--fg-tertiary)]"
      >
        {label}
      </td>
    </tr>
  );
}

function Row({ label, values }: { label: string; values: (string | null)[] }) {
  return (
    <tr className="border-t border-[var(--border-subtle)]">
      <td className="sticky left-0 z-10 border-r border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 py-2 text-[var(--fg-tertiary)]">
        {label}
      </td>
      {values.map((v, i) => (
        <td key={i} className="border-r border-[var(--border-subtle)] px-3 py-2 last:border-r-0">
          {v ?? "—"}
        </td>
      ))}
    </tr>
  );
}

function NumericRow({
  label,
  values,
  higherBetter,
}: {
  label: string;
  values: (number | null)[];
  higherBetter: boolean;
}) {
  const numeric = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const best = numeric.length ? (higherBetter ? Math.max(...numeric) : Math.min(...numeric)) : null;
  const worst = numeric.length ? (higherBetter ? Math.min(...numeric) : Math.max(...numeric)) : null;

  return (
    <tr className="border-t border-[var(--border-subtle)]">
      <td className="sticky left-0 z-10 border-r border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 py-2 text-[var(--fg-tertiary)]">
        {label}
      </td>
      {values.map((v, i) => {
        const isBest = best !== null && v === best;
        const isWorst = worst !== null && v === worst && best !== worst;
        return (
          <td
            key={i}
            className={cn(
              "border-r border-[var(--border-subtle)] px-3 py-2 last:border-r-0 num",
              isBest && "bg-[var(--green-500)]/10 font-semibold text-[var(--green-700)] dark:text-[var(--green-300)]",
              isWorst && "text-[var(--fg-tertiary)]",
            )}
          >
            <span className="inline-flex items-center gap-1">
              {isBest ? <span aria-label="best">▲</span> : isWorst ? <span aria-label="worst">▼</span> : null}
              {v === null ? "—" : Number.isInteger(v) ? formatNumber(v) : v.toFixed(1)}
            </span>
          </td>
        );
      })}
    </tr>
  );
}
