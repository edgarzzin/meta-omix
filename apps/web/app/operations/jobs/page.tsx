"use client";

import { ActivityIcon, ExternalLinkIcon } from "lucide-react";

import { StatusDot } from "@/components/scientific/status-dot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFlowerHealth } from "@/lib/queries";

const BEAT_SCHEDULE = [
  {
    name: "refresh-stale-datasets-nightly",
    task: "app.workers.tasks.ingestion.refresh_stale_datasets",
    cadence: "every 24h",
    description: "Re-fetch citations + papers_derived for datasets older than 24h.",
  },
  {
    name: "backup-postgres-nightly",
    task: "app.workers.tasks.maintenance.backup_postgres",
    cadence: "every 24h",
    description: "pg_dump → MinIO with 30d retention.",
  },
  {
    name: "rescore-all-weekly",
    task: "app.workers.tasks.maintenance.rescore_all",
    cadence: "every 7d",
    description: "Recompute Opportunity Scores for the entire index.",
  },
];

const QUEUES = [
  { name: "ingestion", consumers: "worker", description: "External API ingestion (GEO, SRA, etc.)" },
  { name: "ai-cpu", consumers: "worker", description: "Local embeddings + LLM (Ollama)." },
  { name: "ai-gpu", consumers: "worker (optional)", description: "GPU-bound embeddings if NVIDIA available." },
  { name: "ai-cloud", consumers: "worker", description: "BYOK cloud LLM calls." },
  { name: "reports", consumers: "worker", description: "Report generation." },
  { name: "maintenance", consumers: "worker", description: "Refresh, rescore, backups." },
];

export default function JobsPage() {
  const flower = useFlowerHealth();
  // FE-GAP-052 — use the browser-facing URL for the iframe + deep link.
  // `flower.data?.url` is the docker-internal URL used by the API for its
  // server-side health probe; the browser cannot resolve docker DNS names.
  const flowerUrl = flower.data?.external_url ?? "http://localhost:5556";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Operations</p>
          <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            <ActivityIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
            Jobs
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            Celery workers, RedBeat schedule and queue topology. Open Flower for live task introspection.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" iconRight={<ExternalLinkIcon className="size-3.5" />}>
          <a href={flowerUrl} target="_blank" rel="noopener noreferrer">
            Open Flower
          </a>
        </Button>
      </header>

      {/* FE-GAP-052 — sandboxed Flower iframe with graceful fallback when the
          health probe shows the service unreachable. */}
      <section className="card-shell overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
          <h2 className="inline-flex items-center gap-2 text-[var(--text-sm)] font-semibold">
            <ActivityIcon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
            Flower
          </h2>
          <span className="inline-flex items-center gap-2 text-[var(--text-xs)]">
            <StatusDot tone={flower.data?.healthy ? "ok" : "off"} />
            <span className="text-[var(--fg-secondary)]">
              {flower.isLoading
                ? "Checking…"
                : flower.data?.healthy
                  ? `Live · ${flower.data.detail ?? ""}`
                  : flower.data?.detail ?? "Unreachable"}
            </span>
          </span>
        </div>
        {flower.isLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : flower.data?.healthy ? (
          <iframe
            title="Celery Flower"
            src={flowerUrl}
            sandbox="allow-scripts allow-same-origin allow-forms"
            className="h-[600px] w-full bg-[var(--bg-default)]"
          />
        ) : (
          <div className="grid h-48 place-items-center px-4 text-center text-[var(--text-sm)] text-[var(--fg-muted)]">
            Flower is not reachable at <code className="font-mono">{flowerUrl}</code>.<br />
            <span className="text-[var(--text-xs)]">
              Bring it up with <code>docker compose up flower</code> and refresh.
            </span>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-[var(--text-md)] font-semibold">Periodic tasks (RedBeat)</h2>
        <div className="card-shell overflow-hidden p-0">
          <table className="w-full text-[var(--text-sm)]">
            <thead className="bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Schedule</th>
                <th className="px-3 py-2 text-left font-medium">Task</th>
                <th className="px-3 py-2 text-left font-medium">Cadence</th>
              </tr>
            </thead>
            <tbody>
              {BEAT_SCHEDULE.map((b) => (
                <tr key={b.name} className="border-t border-[var(--border-subtle)]">
                  <td className="px-4 py-2.5 align-top font-medium">{b.name}</td>
                  <td className="px-3 py-2.5 align-top">
                    <p className="accession text-[var(--text-xs)] text-[var(--fg-secondary)]">{b.task}</p>
                    <p className="mt-0.5 text-[var(--text-xs)] text-[var(--fg-tertiary)]">{b.description}</p>
                  </td>
                  <td className="px-3 py-2.5 align-top"><Badge variant="neutral">{b.cadence}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[var(--text-md)] font-semibold">Queues</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {QUEUES.map((q) => (
            <div key={q.name} className="card-shell p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[var(--text-sm)] font-semibold accession">{q.name}</h3>
                <Badge variant="neutral">{q.consumers}</Badge>
              </div>
              <p className="mt-1 text-[var(--text-xs)] text-[var(--fg-tertiary)]">{q.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
