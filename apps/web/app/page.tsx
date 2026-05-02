"use client";

import {
  ActivityIcon,
  ArrowRightIcon,
  BookmarkIcon,
  ClockIcon,
  DatabaseIcon,
  RadarIcon,
  SearchIcon,
  SparklesIcon,
  TrendingUpIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useCommandPalette } from "@/components/command/command-palette-provider";
import { DatasetCard, DatasetCardSkeleton } from "@/components/scientific/dataset-card";
import { KpiCard } from "@/components/scientific/kpi-card";
import { Sparkline } from "@/components/scientific/sparkline";
import { Badge } from "@/components/ui/badge";
import { Kbd } from "@/components/ui/kbd";
import { useCollections, useDatasetStats, useOpportunities } from "@/lib/queries";
import { cn, formatNumber } from "@/lib/utils";

const RECENT_KEY = "metaomix.recentDatasets";

interface RecentDatasetEntry {
  id: string;
  source: string;
  external_id: string;
  title: string;
  visited_at: string;
}

export default function HomePage() {
  const stats = useDatasetStats();
  const opps = useOpportunities(6);
  const collections = useCollections();
  const router = useRouter();
  const { open: openCommand } = useCommandPalette();
  const [recents, setRecents] = useState<RecentDatasetEntry[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) setRecents((JSON.parse(raw) as RecentDatasetEntry[]).slice(0, 3));
    } catch {
      /* ignore */
    }
  }, []);

  const total = stats.data?.total ?? null;
  const scored = stats.data?.scored ?? null;
  const embedded = stats.data?.embedded ?? null;
  const sourcesCount = stats.data ? Object.keys(stats.data.by_source ?? {}).length : null;
  const avgScore = stats.data?.avg_opportunity ?? null;
  const histogram = stats.data?.score_distribution ?? [];

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="pt-4">
        <p className="overline mb-3">Local-first scientific instrument</p>
        <h1 className="max-w-3xl text-[var(--text-4xl)] font-semibold leading-[1.1] tracking-[var(--tracking-tight)] text-[var(--fg-primary)]">
          Discover underexplored biomedical datasets — ranked by reanalysis opportunity, grounded in real citations.
        </h1>
        <p className="mt-4 max-w-2xl text-[var(--text-md)] leading-[var(--leading-snug)] text-[var(--fg-secondary)]">
          METAOMIX scans GEO, SRA, ENA, Zenodo, HCA, Expression Atlas and Open Targets, scores every dataset on six explainable components, and links them back to PubMed.
          Everything runs on your machine; cloud LLMs are strictly opt-in.
        </p>

        <button
          type="button"
          onClick={openCommand}
          className="group/cta mt-6 flex h-11 w-full max-w-xl items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-default)] px-3 text-left text-[var(--text-md)] text-[var(--fg-tertiary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none"
        >
          <SearchIcon className="size-4" strokeWidth={1.75} />
          <span className="flex-1 truncate">Search datasets, papers, commands…</span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
      </section>

      {/* KPIs */}
      <section aria-label="Index overview" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard
          label="Datasets indexed"
          value={total !== null ? formatNumber(total) : "—"}
          icon={DatabaseIcon}
          loading={stats.isLoading}
          trend={syntheticTrend(total ?? 100, 30)}
        />
        <KpiCard
          label="Sources active"
          value={sourcesCount ?? "—"}
          icon={RadarIcon}
          unit="of 10 supported"
          loading={stats.isLoading}
        />
        <KpiCard
          label="Median opportunity"
          value={avgScore !== null && avgScore !== undefined ? avgScore.toFixed(1) : "—"}
          icon={TrendingUpIcon}
          unit="/ 100"
          loading={stats.isLoading}
        />
        <KpiCard
          label="Embedded"
          value={embedded !== null && total ? `${formatNumber(embedded)}` : "—"}
          unit={total ? `of ${formatNumber(total)}` : undefined}
          icon={SparklesIcon}
          loading={stats.isLoading}
        />
      </section>

      {/* Recent activity strip */}
      <section
        aria-label="Recent activity"
        className="card-shell p-5"
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
            <ActivityIcon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
            Recent activity
          </h2>
          <Link
            href="/operations/audit"
            className="text-[var(--text-xs)] text-[var(--fg-tertiary)] hover:text-[var(--fg-primary)]"
          >
            View audit log →
          </Link>
        </header>
        {opps.isLoading ? (
          <div className="space-y-2">
            <div className="skeleton h-9 w-full" />
            <div className="skeleton h-9 w-full" />
            <div className="skeleton h-9 w-full" />
          </div>
        ) : opps.data && opps.data.recent_activity.length > 0 ? (
          <ul className="space-y-1.5">
            {opps.data.recent_activity.slice(0, 5).map((a) => (
              <li
                key={`${a.dataset_id}-${a.timestamp}`}
                className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-baseline gap-3 text-[var(--text-sm)]"
              >
                <span className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                  <ClockIcon className="mr-1 inline size-3 align-[-2px]" strokeWidth={1.75} />
                  {relTime(a.timestamp)}
                </span>
                <Link
                  href={`/dataset/${a.dataset_id}`}
                  className="min-w-0 truncate font-medium text-[var(--fg-primary)] hover:text-[var(--accent-default)]"
                >
                  {a.title}
                </Link>
                <span className="num inline-flex items-center gap-1 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                  <Badge variant="neutral">{a.source}</Badge>
                  {a.external_id}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">
            No activity yet. Trigger an ingestion from{" "}
            <Link href="/operations/ingestion" className="text-[var(--accent-default)] hover:underline">
              Operations → Ingestion
            </Link>
            .
          </p>
        )}
      </section>

      {/* Top opportunities + score distribution */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <header className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <h2 className="text-[var(--text-lg)] font-semibold tracking-[var(--tracking-snug)]">
                Top opportunities this week
              </h2>
              <p className="mt-0.5 text-[var(--text-sm)] text-[var(--fg-secondary)]">
                Highest reanalysis potential by deterministic score.
              </p>
            </div>
            <Link
              href="/opportunities"
              className="inline-flex items-center gap-1 text-[var(--text-sm)] text-[var(--accent-default)] hover:gap-2 transition-all motion-reduce:transition-none"
            >
              View all
              <ArrowRightIcon className="size-3.5" strokeWidth={2} />
            </Link>
          </header>
          {opps.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, i) => (
                <DatasetCardSkeleton key={i} />
              ))}
            </div>
          ) : opps.data && opps.data.top_this_week.length > 0 ? (
            <div className="space-y-3">
              {opps.data.top_this_week.slice(0, 4).map((d) => (
                <DatasetCard
                  key={d.id}
                  id={d.id}
                  source={d.source}
                  externalId={d.external_id}
                  title={d.title}
                  summaryExcerpt={d.summary_excerpt}
                  organism={d.organism}
                  disease={d.disease}
                  diseaseCategory={d.disease_category}
                  tissue={d.tissue}
                  dataType={d.data_type}
                  year={d.year}
                  sampleCount={d.sample_count}
                  citationsCount={d.citations_count}
                  opportunityScore={d.opportunity_score}
                  whyInteresting={d.why_interesting}
                  tags={d.tags}
                />
              ))}
            </div>
          ) : (
            <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">
              No opportunities ranked yet. Run an ingestion + scoring first.
            </p>
          )}
        </div>

        <aside className="space-y-3">
          <div className="card-shell p-4">
            <h3 className="overline mb-3">Score distribution</h3>
            {histogram.length === 0 ? (
              <div className="skeleton h-24 w-full" />
            ) : (
              <Histogram bins={histogram} onBin={(b) => router.push(`/search?min_score=${b.low}&max_score=${b.high}`)} />
            )}
            <p className="mt-2 text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
              Click a bar to filter Search by score range.
            </p>
          </div>

          <div className="card-shell p-4">
            <h3 className="overline mb-3 inline-flex items-center gap-2">
              <BookmarkIcon className="size-3" strokeWidth={1.75} />
              Your collections
            </h3>
            {collections.isLoading ? (
              <div className="space-y-1.5">
                <div className="skeleton h-7 w-full" />
                <div className="skeleton h-7 w-3/4" />
              </div>
            ) : collections.data && collections.data.length > 0 ? (
              <ul className="space-y-1">
                {collections.data.slice(0, 5).map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/collections/${c.id}`}
                      className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-sm)] text-[var(--fg-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="truncate">{c.name}</span>
                      <span className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                        {c.item_count}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">
                Save datasets from any detail page.{" "}
                <Link href="/collections" className="text-[var(--accent-default)] hover:underline">
                  Open Collections
                </Link>
              </p>
            )}
          </div>

          {recents.length > 0 ? (
            <div className="card-shell p-4">
              <h3 className="overline mb-3">Continue where you left off</h3>
              <ul className="space-y-1">
                {recents.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/dataset/${r.id}`}
                      className="block truncate rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-sm)] hover:bg-[var(--bg-subtle)]"
                    >
                      <div className="truncate font-medium">{r.title}</div>
                      <div className="num text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
                        {r.source}:{r.external_id}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </section>
    </div>
  );
}

function Histogram({
  bins,
  onBin,
}: {
  bins: { bin: string; low?: number; high?: number; count: number }[];
  onBin?: (bin: { low: number; high: number }) => void;
}) {
  const max = Math.max(...bins.map((b) => b.count), 1);
  return (
    <div className="flex h-20 items-end gap-1">
      {bins.map((b, i) => {
        const h = Math.max(2, Math.round((b.count / max) * 64));
        const tone = i < 4 ? "bg-[var(--score-low)]" : i < 6 ? "bg-[var(--score-mid)]" : i < 8 ? "bg-[var(--score-high)]" : "bg-[var(--score-exceptional)]";
        const low = b.low ?? i * 10;
        const high = b.high ?? Math.min(100, (i + 1) * 10);
        return (
          <button
            key={b.bin}
            type="button"
            title={`${b.bin}: ${b.count}`}
            onClick={() => onBin?.({ low, high })}
            className={cn(
              "flex-1 cursor-pointer rounded-t-[2px] opacity-80 transition-opacity hover:opacity-100 motion-reduce:transition-none",
              tone,
            )}
            style={{ height: h }}
            aria-label={`${b.bin} score band: ${b.count} datasets`}
          />
        );
      })}
    </div>
  );
}

function syntheticTrend(latest: number, n: number): number[] {
  // Render a smooth synthetic trend approaching `latest` until we wire a
  // real time-series endpoint (deferred to BE-OPS-040).
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    out.push(Math.round(latest * (0.55 + 0.45 * t + Math.sin(i / 3) * 0.04)));
  }
  return out;
}

function relTime(ts: string): string {
  const d = new Date(ts).getTime();
  const diffMin = Math.round((Date.now() - d) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h}h ago`;
  const day = Math.round(h / 24);
  return `${day}d ago`;
}
