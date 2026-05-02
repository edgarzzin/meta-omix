"use client";

import { ArrowRight, Bookmark, FileText, MoreHorizontal } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ScoreBadge } from "@/components/scientific/score-badge";
import { cn, formatNumber } from "@/lib/utils";

export interface DatasetCardProps {
  id: string;
  source: string;
  externalId: string;
  title: string;
  summaryExcerpt?: string | null;
  organism?: string | null;
  disease?: string | null;
  diseaseCategory?: string | null;
  tissue?: string | null;
  dataType?: string | null;
  year?: number | null;
  sampleCount: number;
  citationsCount: number;
  opportunityScore?: number | null;
  whyInteresting?: string | null;
  tags?: string[];
  className?: string;
}

export function DatasetCard(props: DatasetCardProps) {
  const tags = (props.tags ?? []).slice(0, 4);
  return (
    <Card hoverable className={cn("group transition-all", props.className)}>
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <ScoreBadge value={props.opportunityScore ?? null} size="md" />

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-baseline gap-2 text-[var(--text-xs)] text-[var(--fg-subtle)]">
              <code className="font-mono tracking-[var(--tracking-wide)]">
                {props.source}:{props.externalId}
              </code>
              {props.year ? <span>· {props.year}</span> : null}
              {props.dataType ? <Badge variant="accent">{props.dataType}</Badge> : null}
              {props.diseaseCategory ? (
                <Badge variant="neutral">{props.diseaseCategory}</Badge>
              ) : null}
            </div>

            <h3 className="text-[var(--text-md)] font-semibold leading-tight tracking-[var(--tracking-tight)] line-clamp-2">
              <Link href={`/dataset/${props.id}`} className="hover:text-[var(--accent-default)]">
                {props.title}
              </Link>
            </h3>

            {props.summaryExcerpt ? (
              <p className="line-clamp-3 text-[var(--text-sm)] leading-snug text-[var(--fg-muted)]">
                {props.summaryExcerpt}
              </p>
            ) : null}

            {tags.length ? (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <Badge key={t} variant="neutral">
                    {t}
                  </Badge>
                ))}
                {(props.tags?.length ?? 0) > tags.length ? (
                  <Badge variant="neutral">+{(props.tags?.length ?? 0) - tags.length}</Badge>
                ) : null}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[var(--text-xs)] text-[var(--fg-muted)]">
              <Stat label="samples" value={formatNumber(props.sampleCount)} />
              <Stat label="citations" value={formatNumber(props.citationsCount)} />
              {props.organism ? <Stat label="organism" value={props.organism} /> : null}
              {props.tissue ? <Stat label="tissue" value={props.tissue} /> : null}
              {props.disease ? <Stat label="disease" value={props.disease} /> : null}
            </div>

            {props.whyInteresting ? (
              <p className="rounded-[var(--radius-sm)] bg-[var(--accent-soft-bg)] px-3 py-2 text-[var(--text-xs)] text-[var(--accent-soft-fg)]">
                {props.whyInteresting}
              </p>
            ) : null}
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex items-center gap-2 px-5 py-2">
        <Button asChild variant="ghost" size="sm" iconRight={<ArrowRight className="size-3.5" />}>
          <Link href={`/dataset/${props.id}`}>View detail</Link>
        </Button>
        <Button variant="ghost" size="sm" iconLeft={<Bookmark className="size-3.5" />}>
          Save
        </Button>
        <Button variant="ai" size="sm" iconLeft={<FileText className="size-3.5" />}>
          Generate report
        </Button>
        <Button variant="ghost" size="icon" aria-label="More" className="ml-auto">
          <MoreHorizontal className="size-4" />
        </Button>
      </CardFooter>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="font-mono tabular-nums text-[var(--fg-default)]">{value}</span>
      <span>{label}</span>
    </span>
  );
}

export function DatasetCardSkeleton() {
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-5">
      <div className="flex items-start gap-4">
        <div className="skeleton h-10 w-14" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3 w-32" />
          <div className="skeleton h-5 w-3/4" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-5/6" />
          <div className="flex gap-1">
            <div className="skeleton h-5 w-16" />
            <div className="skeleton h-5 w-16" />
            <div className="skeleton h-5 w-20" />
          </div>
        </div>
      </div>
    </div>
  );
}
