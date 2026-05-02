"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  BookOpenIcon,
  ClockIcon,
  ExternalLinkIcon,
  PlayIcon,
  RouteIcon,
  TerminalIcon,
} from "lucide-react";
import Link from "next/link";
import { use } from "react";

import { DagViewer } from "@/components/scientific/dag-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { usePipelineRuns } from "@/lib/queries";
import { formatRelativeTime } from "@/lib/utils";

const SPECS: Record<
  string,
  {
    name: string;
    description: string;
    rules: { name: string; tool: string; description: string }[];
    snakeFile: string;
    sampleConfig: string;
  }
> = {
  rnaseq: {
    name: "Bulk RNA-seq",
    description:
      "Two-pass alignment + quantification + differential expression. Outputs are uploaded to MinIO under `pipelines/rnaseq/<run-timestamp>/`.",
    rules: [
      { name: "fastqc", tool: "FastQC 0.12", description: "Per-sample read quality control." },
      { name: "trim", tool: "fastp 0.23", description: "Adapter trimming + per-base QC." },
      { name: "star_align", tool: "STAR 2.7", description: "Spliced alignment to genome." },
      { name: "salmon_quant", tool: "Salmon 1.10", description: "Pseudo-alignment quantification." },
      { name: "deseq2", tool: "pydeseq2 0.4", description: "Differential expression contrasts." },
      { name: "multiqc", tool: "MultiQC 1.25", description: "Aggregate QC report." },
      { name: "upload_to_minio", tool: "aws-cli", description: "Sync results to object storage." },
    ],
    snakeFile: "pipelines/snakemake/rnaseq/Snakefile",
    sampleConfig: `output_dir: "results"
star_index: "/data/genomes/grch38/star"
transcriptome: "/data/genomes/grch38/salmon_index"
gtf: "/data/genomes/grch38/gencode.v44.annotation.gtf"
coldata: "samplesheet.csv"
contrast: ["condition", "case", "control"]
samples:
  sample1:
    r1: "data/sample1_R1.fastq.gz"
    r2: "data/sample1_R2.fastq.gz"
`,
  },
  scrna: {
    name: "Single-cell scanpy",
    description:
      "Tutorial-grade scRNA-seq pipeline that downloads PBMC 3k from 10x and runs QC → cluster → marker genes.",
    rules: [
      { name: "download_pbmc", tool: "curl", description: "Download 10x demo data." },
      { name: "unpack_pbmc", tool: "tar", description: "Extract matrices." },
      { name: "run_scanpy", tool: "scanpy 1.10", description: "QC, normalize, PCA, neighbors, Leiden, UMAP, marker genes." },
    ],
    snakeFile: "pipelines/snakemake/scrna/Snakefile",
    sampleConfig: `output_dir: "results"
n_neighbors: 15
n_pcs: 40
resolution: 0.6
random_state: 42
`,
  },
  microbiome: {
    name: "Microbiome diversity",
    description: "DADA2 (R) wraps the feature-table prep, then scikit-bio computes alpha and beta diversity metrics.",
    rules: [
      { name: "dada2", tool: "DADA2 1.34", description: "Feature-table preparation (or pass-through if already provided)." },
      { name: "diversity", tool: "scikit-bio 0.6", description: "Shannon, Chao1, observed_otus + Bray-Curtis distance." },
    ],
    snakeFile: "pipelines/snakemake/microbiome/Snakefile",
    sampleConfig: `output_dir: "results"
feature_table: "data/feature-table.tsv"
taxonomy: "data/taxonomy.tsv"
`,
  },
};

interface PageProps {
  params: Promise<{ kind: string }>;
}

export default function PipelineDetailPage({ params }: PageProps) {
  const { kind } = use(params);
  const spec = SPECS[kind];

  if (!spec) {
    return (
      <EmptyState
        title="Unknown pipeline"
        description={`No spec for "${kind}". Choose one of: ${Object.keys(SPECS).join(", ")}.`}
        actions={
          <Button asChild variant="outline">
            <Link href="/pipelines">Back to pipelines</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon className="size-3.5" />}>
          <Link href="/pipelines">Back to pipelines</Link>
        </Button>
      </div>

      <header className="space-y-2">
        <p className="overline">Pipeline · {kind}</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <RouteIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          {spec.name}
        </h1>
        <p className="max-w-3xl text-[var(--text-md)] text-[var(--fg-secondary)]">{spec.description}</p>
      </header>

      <section className="card-shell p-5 space-y-4">
        <h2 className="overline">Rules (DAG)</h2>
        <SnakefileDag kind={kind} />
        <details className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
          <summary className="cursor-pointer text-[var(--text-xs)] font-medium text-[var(--fg-secondary)]">
            Hand-curated rule list ({spec.rules.length})
          </summary>
          <ol className="mt-3 space-y-2">
            {spec.rules.map((r, i) => (
              <li
                key={r.name}
                className="grid grid-cols-[24px_minmax(0,1fr)_140px] items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3"
              >
                <span className="num grid size-6 place-items-center rounded-[var(--radius-full)] bg-[var(--accent-soft-bg)] text-[var(--text-xs)] text-[var(--accent-soft-fg)]">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-[var(--text-sm)] font-medium">{r.name}</p>
                  <p className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">{r.description}</p>
                </div>
                <Badge variant="neutral">{r.tool}</Badge>
              </li>
            ))}
          </ol>
        </details>
      </section>

      <section className="card-shell p-5">
        <h2 className="overline mb-3 inline-flex items-center gap-2">
          <ClockIcon className="size-3.5" aria-hidden /> Run history
        </h2>
        <PipelineRuns kind={kind} />
      </section>

      <section className="card-shell overflow-hidden p-0">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
          <h2 className="inline-flex items-center gap-2 text-[var(--text-sm)] font-semibold">
            <TerminalIcon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
            Run locally
          </h2>
          <Badge variant="neutral">bash</Badge>
        </header>
        <pre className="overflow-x-auto px-4 py-4 font-mono text-[var(--text-xs)] leading-relaxed">
{`cd ${spec.snakeFile.replace("/Snakefile", "")}
snakemake --use-conda --cores 4 --configfile config.yaml`}
        </pre>
      </section>

      <section className="card-shell overflow-hidden p-0">
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
          <h2 className="inline-flex items-center gap-2 text-[var(--text-sm)] font-semibold">
            <PlayIcon className="size-4 text-[var(--fg-tertiary)]" strokeWidth={1.75} />
            Sample config.yaml
          </h2>
          <Badge variant="neutral">yaml</Badge>
        </header>
        <pre className="overflow-x-auto px-4 py-4 font-mono text-[var(--text-xs)] leading-relaxed">
          {spec.sampleConfig}
        </pre>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" iconLeft={<BookOpenIcon className="size-3.5" />}>
          <a
            href={`https://github.com/metaomix/metaomix/tree/main/${spec.snakeFile.replace("/Snakefile", "")}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on GitHub
          </a>
        </Button>
      </div>
    </div>
  );
}

function SnakefileDag({ kind }: { kind: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["snakefile", kind] as const,
    queryFn: async () => {
      const r = await fetch(`/api/snakefile/${kind}`, { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    },
    staleTime: 5 * 60_000,
  });
  if (isLoading) return <Skeleton className="h-[480px] w-full" />;
  if (error) {
    return (
      <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">
        Snakefile unavailable: {(error as Error).message}
      </p>
    );
  }
  if (!data) return null;
  return <DagViewer kind={kind} snakefile={data} />;
}

function PipelineRuns({ kind }: { kind: string }) {
  const runs = usePipelineRuns(kind);
  if (runs.isLoading) return <Skeleton className="h-32 w-full" />;
  if (runs.error) {
    return (
      <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">
        Run history unavailable: {(runs.error as Error).message}
      </p>
    );
  }
  if (!runs.data || runs.data.length === 0) {
    return (
      <p className="text-[var(--text-xs)] text-[var(--fg-muted)]">
        No runs yet — kick one off with the command above.
      </p>
    );
  }
  return (
    <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
      <table className="w-full text-[var(--text-xs)]">
        <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
          <tr>
            <th className="px-3 py-2 text-left font-medium">Started</th>
            <th className="px-3 py-2 text-left font-medium">Status</th>
            <th className="px-3 py-2 text-right font-medium">Duration</th>
            <th className="px-3 py-2 text-right font-medium">Log</th>
          </tr>
        </thead>
        <tbody>
          {runs.data.map((r) => {
            const start = new Date(r.started_at);
            const end = r.finished_at ? new Date(r.finished_at) : null;
            const durationMs = end ? end.getTime() - start.getTime() : null;
            return (
              <tr key={r.id} className="border-b border-[var(--border-subtle)] last:border-b-0">
                <td className="px-3 py-2" title={r.started_at}>
                  {formatRelativeTime(r.started_at)}
                </td>
                <td className="px-3 py-2">
                  <Badge
                    variant={
                      r.status === "success"
                        ? "success"
                        : r.status === "failure"
                          ? "neutral"
                          : "accent"
                    }
                  >
                    {r.status}
                  </Badge>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {durationMs != null ? `${Math.round(durationMs / 1000)}s` : "—"}
                </td>
                <td className="px-3 py-2 text-right">
                  {r.snakemake_log_url ? (
                    <a
                      href={r.snakemake_log_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent-default)] hover:underline"
                    >
                      Log <ExternalLinkIcon className="size-3" aria-hidden />
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
