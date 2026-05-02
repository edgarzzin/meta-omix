"use client";

import { useMutation } from "@tanstack/react-query";
import { ActivityIcon, DatabaseIcon, PlayIcon, RefreshCwIcon } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";

import { StatusDot } from "@/components/scientific/status-dot";
import { TaskProgress } from "@/components/scientific/task-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/api-client";
import { useDatasetStats } from "@/lib/queries";
import { formatNumber } from "@/lib/utils";
import { Suspense, useEffect, useRef, useState } from "react";

const SOURCES = [
  { value: "GEO", label: "GEO", example: "alzheimer disease" },
  { value: "SRA", label: "SRA", example: "RNA-seq cancer" },
  { value: "Zenodo", label: "Zenodo", example: "biomarker" },
  { value: "ENA", label: "ENA", example: "PRJEB12345" },
  { value: "ExpressionAtlas", label: "Expression Atlas", example: "E-MTAB-100" },
  { value: "HCA", label: "HCA Data Portal", example: "<project-uuid>" },
];

export default function IngestionPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const [source, setSource] = useQueryState("source", parseAsString.withDefault("GEO"));
  const [term, setTerm] = useQueryState("term", parseAsString.withDefault(""));
  const [maxResults, setMaxResults] = useQueryState("max", parseAsInteger.withDefault(25));
  const [taskId, setTaskId] = useState<string | null>(null);

  const stats = useDatasetStats();
  const ingest = useMutation({
    mutationFn: () =>
      apiClient.post<{ task_id: string; status: string }>("/datasets/ingest", {
        source,
        term: term || SOURCES.find((s) => s.value === source)?.example,
        max_results: maxResults,
      }),
    onSuccess: (data) => {
      setTaskId(data.task_id);
    },
  });

  const counts = stats.data?.by_source ?? {};

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <p className="overline">Operations</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <DatabaseIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Ingestion
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Trigger a sync against any wired source. Tasks queue under Celery and execute respecting per-source rate limits + circuit breakers.
        </p>
      </header>

      <section className="card-shell p-5">
        <h2 className="overline mb-3">Trigger sync</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[180px_minmax(0,1fr)_120px_120px]">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            aria-label="Source"
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-2 text-[var(--text-sm)] text-[var(--fg-primary)] outline-none focus:border-[var(--border-focus)]"
          >
            {SOURCES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={SOURCES.find((s) => s.value === source)?.example}
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 text-[var(--text-sm)] outline-none placeholder:text-[var(--fg-tertiary)] focus:border-[var(--border-focus)]"
          />
          <input
            type="number"
            value={maxResults}
            onChange={(e) => setMaxResults(Number(e.target.value) || 25)}
            min={1}
            max={500}
            className="h-9 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 text-[var(--text-sm)] num outline-none focus:border-[var(--border-focus)]"
            aria-label="Max results"
          />
          <Button
            onClick={() => ingest.mutate()}
            disabled={ingest.isPending}
            iconLeft={ingest.isPending ? <RefreshCwIcon className="size-3.5 animate-spin" /> : <PlayIcon className="size-3.5" />}
          >
            {ingest.isPending ? "Queuing…" : "Sync"}
          </Button>
        </div>
        {taskId ? (
          <div className="mt-4">
            <TaskProgress taskId={taskId} onComplete={() => stats.refetch()} />
          </div>
        ) : null}
      </section>

      <LiveFeed />

      <section>
        <h2 className="mb-3 text-[var(--text-md)] font-semibold">Per-source state</h2>
        {stats.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="card-shell overflow-hidden p-0">
            <table className="w-full text-[var(--text-sm)]">
              <thead className="bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Source</th>
                  <th className="px-3 py-2 text-left font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Records</th>
                  <th className="px-3 py-2 text-left font-medium">Tier</th>
                </tr>
              </thead>
              <tbody>
                {SOURCES.map((s) => {
                  const c = counts[s.value] ?? 0;
                  return (
                    <tr key={s.value} className="border-t border-[var(--border-subtle)]">
                      <td className="px-4 py-2 font-medium">{s.label}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-2">
                          <StatusDot tone={c > 0 ? "ok" : "off"} />
                          <span className="text-[var(--text-xs)] text-[var(--fg-secondary)]">
                            {c > 0 ? "Active" : "Inactive"}
                          </span>
                        </span>
                      </td>
                      <td className="num px-3 py-2 text-right">{formatNumber(c)}</td>
                      <td className="px-3 py-2"><Badge variant="neutral">T{s.value === "GEO" || s.value === "SRA" ? 1 : 2}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

interface LiveEvent {
  timestamp: string;
  source?: string;
  event?: string;
  message?: string;
  raw?: string;
}

function LiveFeed() {
  // FE-GAP-050 — SSE subscription to /events/ingestion with exponential backoff.
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const sourceRef = useRef<EventSource | null>(null);
  const backoffRef = useRef<number>(1000);

  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    function open() {
      const url = "/api/v1/events/ingestion";
      const es = new EventSource(url, { withCredentials: false });
      sourceRef.current = es;
      es.addEventListener("open", () => {
        if (cancelled) return;
        backoffRef.current = 1000;
        setStatus("live");
      });
      es.addEventListener("ingestion", (event) => {
        if (cancelled) return;
        const data = (event as MessageEvent).data;
        try {
          const parsed = JSON.parse(data) as LiveEvent;
          setEvents((prev) =>
            [{ ...parsed, timestamp: parsed.timestamp ?? new Date().toISOString() }, ...prev].slice(
              0,
              50,
            ),
          );
        } catch {
          setEvents((prev) =>
            [
              { raw: String(data), timestamp: new Date().toISOString() },
              ...prev,
            ].slice(0, 50),
          );
        }
      });
      es.addEventListener("error", () => {
        if (cancelled) return;
        setStatus("offline");
        es.close();
        sourceRef.current = null;
        const wait = Math.min(backoffRef.current, 30_000);
        timer = window.setTimeout(open, wait);
        backoffRef.current = Math.min(backoffRef.current * 2, 30_000);
      });
    }

    open();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      sourceRef.current?.close();
    };
  }, []);

  return (
    <section className="card-shell p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="overline inline-flex items-center gap-2">
          <ActivityIcon className="size-3.5" aria-hidden /> Live feed
        </h2>
        <span className="inline-flex items-center gap-2 text-[var(--text-2xs)]">
          <StatusDot
            tone={status === "live" ? "ok" : status === "connecting" ? "warn" : "off"}
          />
          <span className="capitalize text-[var(--fg-muted)]">{status}</span>
        </span>
      </div>
      {events.length === 0 ? (
        <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">
          Waiting for events… kick off an ingestion above to see it stream in.
        </p>
      ) : (
        <ul className="max-h-72 space-y-1.5 overflow-y-auto font-mono text-[var(--text-2xs)]">
          {events.map((e, i) => (
            <li
              key={`${e.timestamp}:${i}`}
              className="grid grid-cols-[120px_minmax(0,1fr)] gap-2 border-b border-[var(--border-subtle)] py-1 last:border-b-0"
            >
              <span className="text-[var(--fg-tertiary)]">
                {new Date(e.timestamp).toLocaleTimeString()}
              </span>
              <span className="truncate">
                {e.source ? (
                  <span className="mr-2 rounded-[var(--radius-xs)] bg-[var(--accent-soft-bg)] px-1 text-[var(--accent-soft-fg)]">
                    {e.source}
                  </span>
                ) : null}
                {e.event ? (
                  <span className="mr-2 text-[var(--fg-muted)]">{e.event}</span>
                ) : null}
                {e.message ?? e.raw ?? ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
