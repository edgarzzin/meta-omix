"use client";

import { ArrowRightIcon, BookOpenIcon, RouteIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const PIPELINES = [
  {
    slug: "rnaseq",
    name: "Bulk RNA-seq",
    icon: "🧬", // sentinela aceitável: only used as background watermark, decorativo
    description: "FastQC → fastp → STAR / Salmon → DESeq2 → MultiQC. Uploads results to MinIO.",
    inputs: ["paired-end FASTQ", "STAR genome index", "Salmon transcriptome index", "Sample sheet (CSV)"],
    outputs: ["BAM aligned", "Salmon quant.sf per sample", "DESeq2 results.tsv", "MultiQC HTML"],
    runtime: "~30 min on 8 cores per sample",
    tools: ["STAR 2.7", "Salmon 1.10", "fastp 0.23", "MultiQC 1.25", "pydeseq2 0.4"],
  },
  {
    slug: "scrna",
    name: "Single-cell scanpy",
    description: "QC → normalize → PCA → neighbors → Leiden → UMAP → marker genes. Demos on PBMC 3k.",
    inputs: ["10x mtx folder or .h5ad"],
    outputs: ["UMAP PNG", "marker_genes.csv per cluster"],
    runtime: "~5 min on PBMC 3k",
    tools: ["scanpy 1.10", "leidenalg", "anndata 0.11"],
  },
  {
    slug: "microbiome",
    name: "Microbiome diversity",
    description: "DADA2 wrapper → scikit-bio alpha (Shannon, Chao1) + beta (Bray-Curtis) diversity.",
    inputs: ["OTU/ASV table TSV"],
    outputs: ["alpha.tsv", "beta_unifrac.tsv"],
    runtime: "~2 min on 100 samples",
    tools: ["DADA2 1.34", "scikit-bio 0.6"],
  },
];

export default function PipelinesPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <p className="overline">Analysis</p>
        <h1 className="inline-flex items-center gap-2 text-[var(--text-3xl)] font-semibold tracking-[var(--tracking-tight)]">
          <RouteIcon className="size-7 text-[var(--fg-tertiary)]" strokeWidth={1.5} />
          Pipelines
        </h1>
        <p className="max-w-2xl text-[var(--text-md)] text-[var(--fg-secondary)]">
          Reproducible Snakemake workflows shipped with METAOMIX. Configure inputs, run locally with `--use-conda`, results land in MinIO.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {PIPELINES.map((p) => (
          <article key={p.slug} className="card-shell flex flex-col gap-3 p-5 transition-colors hover:border-[var(--accent-default)]/50">
            <header className="flex items-start justify-between">
              <div>
                <h2 className="text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">{p.name}</h2>
                <p className="num mt-0.5 text-[var(--text-xs)] text-[var(--fg-tertiary)]">{p.runtime}</p>
              </div>
              <Badge variant="accent">Snakemake</Badge>
            </header>
            <p className="text-[var(--text-sm)] text-[var(--fg-secondary)]">{p.description}</p>
            <div className="grid grid-cols-2 gap-3 pt-1 text-[var(--text-xs)]">
              <div>
                <p className="overline mb-1">Inputs</p>
                <ul className="space-y-0.5 text-[var(--fg-secondary)]">
                  {p.inputs.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="overline mb-1">Outputs</p>
                <ul className="space-y-0.5 text-[var(--fg-secondary)]">
                  {p.outputs.map((x) => (
                    <li key={x}>· {x}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="text-[var(--text-2xs)] text-[var(--fg-tertiary)]">
              <span className="overline">Tools</span>{" "}
              <span className="num">{p.tools.join(" · ")}</span>
            </div>
            <footer className="mt-auto flex items-center gap-2">
              <Button asChild size="sm" variant="default" iconRight={<ArrowRightIcon className="size-3" />}>
                <Link href={`/pipelines/${p.slug}`}>Configure run</Link>
              </Button>
              <Button asChild size="sm" variant="ghost" iconLeft={<BookOpenIcon className="size-3.5" />}>
                <a
                  href={`https://github.com/metaomix/metaomix/tree/main/pipelines/snakemake/${p.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Source
                </a>
              </Button>
            </footer>
          </article>
        ))}
      </div>
    </div>
  );
}
