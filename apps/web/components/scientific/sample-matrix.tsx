"use client";

import { DownloadIcon, RefreshCwIcon } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface SampleMatrixProps {
  datasetId: string;
  /** Server endpoint that returns a PNG. Defaults to METAOMIX backend. */
  pngUrl?: string;
  /** Optional CSV download URL. */
  csvUrl?: string;
  className?: string;
  caption?: string;
}

/**
 * Server-rendered sample matrix heatmap.
 *
 * The backend renders the heatmap with matplotlib, caches the PNG in MinIO
 * keyed by `(dataset_id, params_hash)`, and exposes both the PNG and a
 * CSV download. The frontend component just embeds the image, offers a
 * "regenerate" button (cache-busting query string) and a CSV download link.
 *
 * For a fully interactive heatmap we'd embed Plotly — but server-side PNG
 * keeps initial bundle small and gives consistent rendering for PDF export
 * (which is the intended consumer per FRONTEND.md §11.2).
 */
export function SampleMatrix({
  datasetId,
  pngUrl,
  csvUrl,
  className,
  caption,
}: SampleMatrixProps) {
  const titleId = useId();
  const [version, setVersion] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const url =
    (pngUrl ?? `/api/v1/datasets/${datasetId}/sample-matrix.png`) +
    (version > 0 ? `?v=${version}` : "");
  const csv = csvUrl ?? `/api/v1/datasets/${datasetId}/sample-matrix.csv`;

  return (
    <figure className={cn("space-y-2", className)}>
      <div className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)]">
        {!loaded && !errored ? (
          <Skeleton className="h-72 w-full" aria-hidden />
        ) : null}
        {errored ? (
          <div className="flex h-72 items-center justify-center text-[var(--text-sm)] text-[var(--fg-muted)]">
            Sample matrix unavailable for this dataset.
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt={`Sample × feature heatmap for dataset ${datasetId}`}
            aria-labelledby={titleId}
            className={cn(
              "block w-full",
              loaded ? "opacity-100" : "opacity-0",
              "transition-opacity duration-200 motion-reduce:transition-none",
            )}
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
          />
        )}
      </div>
      <figcaption
        id={titleId}
        className="flex flex-wrap items-center justify-between gap-2 text-[var(--text-xs)] text-[var(--fg-muted)]"
      >
        <span>{caption ?? "Sample × feature heatmap (server-rendered, cached)."}</span>
        <span className="inline-flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCwIcon className="size-3" />}
            onClick={() => {
              setLoaded(false);
              setErrored(false);
              setVersion((v) => v + 1);
            }}
            aria-label="Regenerate sample matrix"
          >
            Refresh
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            iconLeft={<DownloadIcon className="size-3" />}
          >
            <a href={csv} target="_blank" rel="noopener noreferrer" download>
              CSV
            </a>
          </Button>
        </span>
      </figcaption>
    </figure>
  );
}
