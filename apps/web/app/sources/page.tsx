"use client";

import {
  ActivityIcon,
  BookOpenIcon,
  ExternalLinkIcon,
  PlayIcon,
  RadarIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useMemo, useState } from "react";

import { KpiCard } from "@/components/scientific/kpi-card";
import { Sparkline } from "@/components/scientific/sparkline";
import { StatusDot } from "@/components/scientific/status-dot";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/api-client";
import {
  useDatasetStats,
  useDatasetTimeseries,
  useSourcesStatus,
  type SourceStatus,
} from "@/lib/queries";
import { useMutation } from "@tanstack/react-query";
import { formatNumber, formatRelativeTime } from "@/lib/utils";

interface SourceMeta {
  key: string;
  name: string;
  tier: 1 | 2 | 3;
  description: string;
  docs: string;
  ingestSource: string; // value sent to /datasets/ingest
  example: string;
  externalUrl: string;
}

const SOURCES: SourceMeta[] = [
  { key: "GEO", name: "GEO", tier: 1, description: "NCBI Gene Expression Omnibus", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#geo", ingestSource: "GEO", example: "alzheimer", externalUrl: "https://www.ncbi.nlm.nih.gov/geo/" },
  { key: "PubMed", name: "PubMed", tier: 1, description: "Bibliographic linkage via Entrez", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#pubmed", ingestSource: "GEO", example: "alzheimer", externalUrl: "https://pubmed.ncbi.nlm.nih.gov/" },
  { key: "iCite", name: "iCite", tier: 1, description: "NIH citation enrichment", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#icite", ingestSource: "GEO", example: "alzheimer", externalUrl: "https://icite.od.nih.gov/" },
  { key: "SRA", name: "SRA", tier: 2, description: "Sequence Read Archive", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#sra", ingestSource: "SRA", example: "RNA-seq cancer", externalUrl: "https://www.ncbi.nlm.nih.gov/sra" },
  { key: "Zenodo", name: "Zenodo", tier: 2, description: "Open scientific repository", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#zenodo", ingestSource: "Zenodo", example: "biomarker", externalUrl: "https://zenodo.org/" },
  { key: "EuropePMC", name: "Europe PMC", tier: 2, description: "EBI bibliographic fallback for PubMed", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#europe-pmc", ingestSource: "GEO", example: "alzheimer", externalUrl: "https://europepmc.org/" },
  { key: "ENA", name: "ENA", tier: 3, description: "European Nucleotide Archive — `PRJEB`/`ERX`", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#ena", ingestSource: "ENA", example: "PRJEB12345", externalUrl: "https://www.ebi.ac.uk/ena/" },
  { key: "ExpressionAtlas", name: "Expression Atlas", tier: 3, description: "EBI expression matrices (RNA-seq processed)", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#expression-atlas", ingestSource: "ExpressionAtlas", example: "E-MTAB-100", externalUrl: "https://www.ebi.ac.uk/gxa/" },
  { key: "OpenTargets", name: "Open Targets", tier: 3, description: "Gene-disease associations enrichment (GraphQL)", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#open-targets", ingestSource: "GEO", example: "EFO_0000249", externalUrl: "https://platform.opentargets.org/" },
  { key: "HCA", name: "HCA Data Portal", tier: 3, description: "Human Cell Atlas (Azul service)", docs: "https://github.com/metaomix/metaomix/blob/main/docs/ingestion.md#hca", ingestSource: "HCA", example: "<project-uuid>", externalUrl: "https://data.humancellatlas.org/" },
];

export default function SourcesPage() {
  const stats = useDatasetStats();
  // FE-GAP-024 — first-class /sources/status endpoint replaces inferred health.
  const status = useSourcesStatus();
  const counts = stats.data?.by_source ?? {};
  const statusByName = useMemo(() => {
    const m = new Map<string, SourceStatus>();
    for (const s of status.data ?? []) m.set(s.name, s);
    return m;
  }, [status.data]);
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const activeSources = (status.data ?? []).filter((s) => s.healthy).length;
  const healthyPct =
    status.data && status.data.length > 0
      ? Math.round((activeSources / status.data.length) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Discover</p>
          <h1 className="text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            Sources
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            10 public biomedical archives wired into METAOMIX. Trigger a sync, jump to docs, or open the source upstream.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Total records" value={formatNumber(total)} icon={RadarIcon} loading={stats.isLoading} />
        <KpiCard label="Sources connected" value={SOURCES.length} icon={RadarIcon} unit="of 10 wired" />
        <KpiCard label="Sources active" value={activeSources} icon={ActivityIcon} unit={`of ${SOURCES.length}`} loading={stats.isLoading} />
        <KpiCard label="Coverage" value={`${healthyPct}%`} icon={ActivityIcon} loading={stats.isLoading} />
      </section>

      <section className="card-shell overflow-hidden p-0">
        <table className="w-full text-[var(--text-sm)]">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">Source</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Tier</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Status</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Records</th>
              <th scope="col" className="px-3 py-2.5 text-left font-medium">Trend</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((s) => {
              const live = statusByName.get(s.key);
              const c = live?.records_total ?? counts[s.key] ?? 0;
              const tone: "ok" | "off" | "warn" = live
                ? live.circuit_open
                  ? "warn"
                  : live.healthy
                    ? "ok"
                    : "warn"
                : c > 0
                  ? "ok"
                  : "off";
              return (
                <SourceRow
                  key={s.key}
                  source={s}
                  count={c}
                  liveStatus={live ?? null}
                  loading={stats.isLoading || status.isLoading}
                  tone={tone}
                />
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function SourceRow({
  source,
  count,
  liveStatus,
  loading,
  tone,
}: {
  source: SourceMeta;
  count: number;
  liveStatus: SourceStatus | null;
  loading: boolean;
  tone: "ok" | "off" | "warn";
}) {
  const [term, setTerm] = useState("");
  const ingest = useMutation({
    mutationFn: () =>
      apiClient.post<{ task_id: string; status: string }>("/datasets/ingest", {
        source: source.ingestSource,
        term: term || source.example,
        max_results: 25,
      }),
  });

  // FE-GAP-025 — real 30d trend from /datasets/stats/timeseries; used as the
  // sparkline data source instead of `syntheticTrend`. The series is global
  // (not per-source) since the endpoint aggregates across sources; per-source
  // timeseries is left as a future enhancement.
  const ts = useDatasetTimeseries("total", 30);
  const trend = useMemo(() => ts.data?.points.map((p) => p.value) ?? [], [ts.data]);

  return (
    <tr className="border-b border-[var(--border-subtle)] last:border-b-0 hover:bg-[var(--bg-subtle)]/50">
      <td className="px-4 py-3 align-top">
        <div className="flex items-center gap-2">
          <span className="text-[var(--text-sm)] font-medium text-[var(--fg-primary)]">{source.name}</span>
        </div>
        <p className="mt-0.5 max-w-md text-[var(--text-xs)] text-[var(--fg-tertiary)]">{source.description}</p>
      </td>
      <td className="px-3 py-3 align-top">
        <Badge variant={source.tier === 1 ? "accent" : source.tier === 2 ? "neutral" : "neutral"}>
          T{source.tier}
        </Badge>
      </td>
      <td className="px-3 py-3 align-top">
        <span className="inline-flex items-center gap-2">
          <StatusDot tone={tone === "warn" ? "warn" : tone} />
          <span className="text-[var(--text-xs)] capitalize text-[var(--fg-secondary)]">
            {liveStatus?.circuit_open
              ? "Circuit open"
              : tone === "ok"
                ? "Healthy"
                : tone === "warn"
                  ? "Degraded"
                  : "Inactive"}
          </span>
          {liveStatus?.last_sync ? (
            <span className="text-[var(--text-2xs)] text-[var(--fg-tertiary)]" title={liveStatus.last_sync}>
              · synced {formatRelativeTime(liveStatus.last_sync)}
            </span>
          ) : null}
          {liveStatus && liveStatus.error_rate_24h > 0 ? (
            <span className="text-[var(--text-2xs)] tabular-nums text-[var(--amber-500)]">
              · {Math.round(liveStatus.error_rate_24h * 100)}% errors 24h
            </span>
          ) : null}
        </span>
      </td>
      <td className="px-3 py-3 text-right align-top">
        {loading ? (
          <Skeleton className="h-4 w-12 ml-auto" />
        ) : (
          <span className="num text-[var(--text-sm)] text-[var(--fg-primary)]">
            {formatNumber(count)}
          </span>
        )}
      </td>
      <td className="px-3 py-3 align-top">
        <Sparkline values={trend} width={80} height={20} className="text-[var(--accent-default)]" />
      </td>
      <td className="px-3 py-3 align-top">
        <div className="flex items-center justify-end gap-1.5">
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={source.example}
            className="h-7 w-32 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-2 text-[var(--text-xs)] text-[var(--fg-primary)] outline-none placeholder:text-[var(--fg-tertiary)] focus:border-[var(--border-focus)]"
            aria-label={`Sync term for ${source.name}`}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => ingest.mutate()}
            disabled={ingest.isPending}
            iconLeft={ingest.isPending ? <RefreshCwIcon className="size-3 animate-spin" /> : <PlayIcon className="size-3" />}
          >
            {ingest.isPending ? "Queued" : "Sync"}
          </Button>
          <a
            href={source.docs}
            target="_blank"
            rel="noopener noreferrer"
            title="Docs"
            className="grid size-7 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]"
          >
            <BookOpenIcon className="size-3.5" strokeWidth={1.75} />
          </a>
          <a
            href={source.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open upstream"
            className="grid size-7 place-items-center rounded-[var(--radius-sm)] text-[var(--fg-tertiary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg-primary)]"
          >
            <ExternalLinkIcon className="size-3.5" strokeWidth={1.75} />
          </a>
        </div>
      </td>
    </tr>
  );
}

