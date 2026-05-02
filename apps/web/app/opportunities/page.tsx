"use client";

import {
  ArrowRightIcon,
  BarChart3Icon,
  ClockIcon,
  HelpCircleIcon,
  RefreshCwIcon,
  SparklesIcon,
  TrendingUpIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { DatasetCard, DatasetCardSkeleton } from "@/components/scientific/dataset-card";
import { ScoreBadge } from "@/components/scientific/score-badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useOpportunities } from "@/lib/queries";
import { ApiError } from "@/lib/api-client";
import { cn, formatNumber } from "@/lib/utils";

export default function OpportunitiesPage() {
  const router = useRouter();
  const opps = useOpportunities(12);

  const onBin = (low: number, high: number) =>
    router.push(`/search?min_score=${low}&max_score=${Math.round(high)}`);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="space-y-1.5">
          <p className="overline">Discover</p>
          <h1 className="text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
            Opportunities
          </h1>
          <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
            Datasets ranked by underexploration × scientific value × reanalysis difficulty. Score is deterministic, weighted across six components.
            <a
              href="https://github.com/metaomix/metaomix/blob/main/docs/scoring.md"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-1 inline-flex items-center gap-1 text-[var(--accent-default)] hover:underline"
            >
              <HelpCircleIcon className="size-3.5" strokeWidth={1.75} />
              Methodology
            </a>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">
            <ClockIcon className="mr-1 inline size-3 align-[-2px]" strokeWidth={1.75} />
            Auto-refresh every 60s
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => opps.refetch()}
            iconLeft={<RefreshCwIcon className={cn("size-3.5", opps.isFetching && "animate-spin")} />}
          >
            Refresh
          </Button>
        </div>
      </header>

      {opps.isError ? (
        <ErrorState
          title="Couldn't load opportunities"
          description={(opps.error as ApiError).message}
          onRetry={() => opps.refetch()}
        />
      ) : null}

      {/* 12-col bento */}
      <div className="grid grid-cols-12 gap-4">
        {/* Top this week — 7 cols */}
        <section
          className="card-shell col-span-12 p-5 lg:col-span-7"
          aria-label="Top opportunities this week"
        >
          <header className="mb-4 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
              <SparklesIcon className="size-4 text-[var(--accent-default)]" strokeWidth={1.75} />
              Top this week
            </h2>
            <Link
              href="/search?sort_by=opportunity_score&sort_order=desc"
              className="inline-flex items-center gap-1 text-[var(--text-xs)] text-[var(--fg-tertiary)] hover:text-[var(--fg-primary)]"
            >
              See all
              <ArrowRightIcon className="size-3" strokeWidth={2} />
            </Link>
          </header>
          {opps.isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <DatasetCardSkeleton key={i} />
              ))}
            </div>
          ) : opps.data && opps.data.top_this_week.length > 0 ? (
            <div className="space-y-3">
              {opps.data.top_this_week.map((d) => (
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
            <EmptyState
              illustration={<SparklesIcon className="size-5" />}
              title="No scored datasets yet"
              description="Trigger an ingestion or run scoring to populate this view."
            />
          )}
        </section>

        {/* Score distribution — 5 cols */}
        <section
          className="card-shell col-span-12 p-5 lg:col-span-5"
          aria-label="Score distribution histogram"
        >
          <header className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
              <BarChart3Icon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
              Score distribution
            </h2>
            <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">10 bins</span>
          </header>
          {opps.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : opps.data && opps.data.score_distribution.length > 0 ? (
            <DistributionPanel
              bins={opps.data.score_distribution.map((b, i) => ({
                bin: b.bin,
                count: b.count,
                low: i * 10,
                high: (i + 1) * 10,
              }))}
              onBin={onBin}
            />
          ) : (
            <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">No score data.</p>
          )}
        </section>

        {/* Rising areas — 6 cols */}
        <section
          className="card-shell col-span-12 p-5 lg:col-span-6"
          aria-label="Rising disease categories"
        >
          <header className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
              <TrendingUpIcon className="size-4 text-[var(--green-500)]" strokeWidth={1.75} />
              Rising areas
            </h2>
            <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">Last 7 days</span>
          </header>
          {opps.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : opps.data && opps.data.rising_areas.length > 0 ? (
            <ul className="space-y-2">
              {opps.data.rising_areas.map((r) => (
                <li
                  key={r.category}
                  className="grid grid-cols-[140px_minmax(0,1fr)_auto_60px] items-center gap-3 text-[var(--text-sm)]"
                >
                  <Link
                    href={`/search?diseases=${encodeURIComponent(r.category)}`}
                    className="truncate font-medium capitalize text-[var(--fg-primary)] hover:text-[var(--accent-default)]"
                  >
                    {r.category}
                  </Link>
                  <CategoryBar count={r.count} max={Math.max(...opps.data.rising_areas.map((x) => x.count))} />
                  <span className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                    {formatNumber(r.count)} ds
                  </span>
                  <ScoreBadge value={r.avg_score} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">
              Not enough recent data to compute trends.
            </p>
          )}
        </section>

        {/* Large & underexplored — 6 cols */}
        <section
          className="card-shell col-span-12 p-5 lg:col-span-6"
          aria-label="Large but underexplored datasets"
        >
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
              Large &amp; underexplored
            </h2>
            <span className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">≥ 100 samples · ≤ 5 cit.</span>
          </header>
          {opps.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : opps.data && opps.data.large_underexplored.length > 0 ? (
            <ul className="space-y-1.5">
              {opps.data.large_underexplored.slice(0, 6).map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/dataset/${d.id}`}
                    className="grid grid-cols-[1fr_60px_60px] items-center gap-3 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-sm)] hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium">{d.title}</div>
                      <div className="num truncate text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
                        {d.source}:{d.external_id}
                      </div>
                    </div>
                    <span className="num text-right text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                      {d.sample_count}n
                    </span>
                    <ScoreBadge value={d.opportunity_score} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">No matching datasets.</p>
          )}
        </section>

        {/* Recent activity — full width footer */}
        <section
          className="card-shell col-span-12 p-5"
          aria-label="Recent activity"
        >
          <h2 className="mb-3 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
            Recent activity
          </h2>
          {opps.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : opps.data && opps.data.recent_activity.length > 0 ? (
            <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 md:grid-cols-2 lg:grid-cols-3">
              {opps.data.recent_activity.slice(0, 9).map((a) => (
                <li
                  key={`${a.dataset_id}-${a.timestamp}`}
                  className="flex items-baseline gap-2 text-[var(--text-sm)]"
                >
                  <span className="num shrink-0 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                    {relTime(a.timestamp)}
                  </span>
                  <Link
                    href={`/dataset/${a.dataset_id}`}
                    className="min-w-0 truncate text-[var(--fg-primary)] hover:text-[var(--accent-default)]"
                  >
                    {a.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">No recent activity.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function DistributionPanel({
  bins,
  onBin,
}: {
  bins: { bin: string; count: number; low: number; high: number }[];
  onBin?: (low: number, high: number) => void;
}) {
  const max = Math.max(...bins.map((b) => b.count), 1);
  const total = bins.reduce((s, b) => s + b.count, 0);
  return (
    <div className="space-y-3">
      <div className="flex h-32 items-end gap-1">
        {bins.map((b, i) => {
          const h = Math.max(3, Math.round((b.count / max) * 100));
          const tone = i < 4 ? "bg-[var(--score-low)]" : i < 6 ? "bg-[var(--score-mid)]" : i < 8 ? "bg-[var(--score-high)]" : "bg-[var(--score-exceptional)]";
          return (
            <button
              key={b.bin}
              type="button"
              onClick={() => onBin?.(b.low, b.high)}
              title={`${b.bin}: ${b.count} datasets`}
              aria-label={`Bin ${b.bin}: ${b.count} datasets. Click to filter Search.`}
              className={cn(
                "group relative flex-1 rounded-t-[2px] opacity-85 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)] motion-reduce:transition-none",
                tone,
              )}
              style={{ height: `${h}%` }}
            >
              <span className="num absolute -top-5 left-1/2 -translate-x-1/2 text-[10px] text-[var(--fg-tertiary)] opacity-0 group-hover:opacity-100">
                {b.count}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-10 gap-1 text-[10px] text-[var(--fg-tertiary)]">
        {bins.map((b) => (
          <span key={b.bin} className="text-center font-mono">
            {b.low}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between text-[var(--text-xs)] text-[var(--fg-tertiary)]">
        <span>{formatNumber(total)} datasets total</span>
        <span>Score 0 — 100</span>
      </div>
    </div>
  );
}

function CategoryBar({ count, max }: { count: number; max: number }) {
  const w = Math.max(4, Math.round((count / max) * 100));
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-[var(--radius-full)] bg-[var(--bg-muted)]">
      <div
        className="h-full rounded-[var(--radius-full)] bg-[var(--accent-default)]"
        style={{ width: `${w}%` }}
      />
    </div>
  );
}

function relTime(ts: string): string {
  const d = new Date(ts).getTime();
  const diffMin = Math.round((Date.now() - d) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h}h`;
  const day = Math.round(h / 24);
  return `${day}d`;
}
