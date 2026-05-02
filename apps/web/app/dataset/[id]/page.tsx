"use client";

import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  CodeIcon,
  ExternalLinkIcon,
  FileTextIcon,
  Loader2Icon,
  MoreHorizontalIcon,
  NotebookIcon,
  PlayIcon,
  RefreshCwIcon,
  SparklesIcon,
} from "lucide-react";
import Link from "next/link";
import { use, useEffect, useState } from "react";

import { CitationTimeline } from "@/components/scientific/citation-timeline";
import { JsonViewer } from "@/components/scientific/json-viewer";
import { MarkdownContent } from "@/components/scientific/markdown-content";
import { MetadataQualityChecklist } from "@/components/scientific/metadata-quality-checklist";
import { OntologyChips } from "@/components/scientific/ontology-chips";
import { PaperGraph } from "@/components/scientific/paper-graph";
import { ProvenanceBadge } from "@/components/scientific/provenance-badge";
import { SampleMatrix } from "@/components/scientific/sample-matrix";
import { ScoreBadge } from "@/components/scientific/score-badge";
import { ScoreBreakdown } from "@/components/scientific/score-breakdown";
import { ScoreRadial } from "@/components/scientific/score-radial";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, apiClient } from "@/lib/api-client";
import {
  useCollections,
  useDataset,
  useExplainDataset,
  useGenerateNotebook,
  useGenerateReport,
  useNotebooks,
  useReports,
  useSaveDatasetToCollection,
  useSimilarPapers,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

const COMPONENT_LABELS: Record<string, string> = {
  sample: "Sample size",
  metadata: "Metadata quality",
  underexploration: "Under-exploration",
  disease: "Disease relevance",
  data_type: "Data type",
  recency: "Recency",
};

const RECENT_KEY = "metaomix.recentDatasets";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function DatasetPage({ params }: PageProps) {
  const { id } = use(params);
  const ds = useDataset(id);
  const similar = useSimilarPapers(id);
  const reports = useReports({ dataset_id: id });
  const notebooks = useNotebooks({ dataset_id: id });

  // Track in localStorage
  useEffect(() => {
    if (!ds.data) return;
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = [
        {
          id: ds.data.id,
          source: ds.data.source,
          external_id: ds.data.external_id,
          title: ds.data.title,
          visited_at: new Date().toISOString(),
        },
        ...list.filter((x: { id: string }) => x.id !== ds.data?.id),
      ].slice(0, 10);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, [ds.data]);

  if (ds.isLoading) return <LoadingSkeleton />;
  if (ds.error) {
    const status = (ds.error as ApiError).status;
    if (status === 404) {
      return (
        <EmptyState
          title="Dataset not found"
          description="It may have been removed, or the URL is incorrect."
          actions={
            <Button asChild variant="outline">
              <Link href="/search">Back to search</Link>
            </Button>
          }
        />
      );
    }
    return (
      <ErrorState
        title="Failed to load dataset"
        description={(ds.error as ApiError).message}
        onRetry={() => ds.refetch()}
      />
    );
  }
  if (!ds.data) return null;
  const dataset = ds.data;

  const breakdown = dataset.score_breakdowns[0];
  const components = breakdown?.components ?? {};
  const breakdownItems = Object.keys(COMPONENT_LABELS).map((key) => {
    const c = components[key];
    return {
      key,
      label: COMPONENT_LABELS[key] ?? key,
      value: c?.normalized_score ?? 0,
      weight: c?.weight ?? 0,
      rationale: c?.rationale ?? null,
    };
  });

  const ontologies =
    dataset.tags?.map((t) => parseOntologyTag(t)).filter((x): x is { id: string; ontology: string; label: string } => x !== null) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon className="size-3.5" />}>
          <Link href="/search">Back to search</Link>
        </Button>
      </div>

      <DatasetHeader dataset={dataset} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Sticky sidebar — score block */}
        <aside className="space-y-4 lg:sticky lg:top-[calc(var(--topbar-height)+24px)] lg:self-start">
          <ScorePanel dataset={dataset} breakdownItems={breakdownItems} />
          <MetadataQualityChecklist
            items={[
              { field: "disease", label: "Disease", present: !!dataset.disease },
              { field: "organism", label: "Organism", present: !!dataset.organism },
              { field: "tissue", label: "Tissue", present: !!dataset.tissue },
              { field: "data_type", label: "Data type", present: !!dataset.data_type },
              { field: "platform", label: "Platform", present: !!dataset.platform },
              { field: "year", label: "Year", present: !!dataset.year },
              { field: "sample_count", label: "Samples", present: dataset.sample_count > 0 },
              { field: "summary", label: "Summary", present: !!dataset.summary },
              { field: "source_url", label: "Source link", present: !!dataset.source_url },
              { field: "ontology_terms", label: "Ontology terms", present: ontologies.length > 0 },
            ]}
          />
        </aside>

        {/* Main tabs */}
        <section>
          <Tabs defaultValue="overview">
            <TabsList className="overflow-x-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="score">Score</TabsTrigger>
              <TabsTrigger value="samples">
                Samples {dataset.samples.length ? `(${dataset.samples.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="papers">
                Papers {dataset.papers.length ? `(${dataset.papers.length})` : ""}
              </TabsTrigger>
              <TabsTrigger value="similar">Similar</TabsTrigger>
              <TabsTrigger value="reports">
                Reports {reports.data ? `(${reports.data.meta.total})` : ""}
              </TabsTrigger>
              <TabsTrigger value="notebooks">
                Notebooks {notebooks.data ? `(${notebooks.data.meta.total})` : ""}
              </TabsTrigger>
              <TabsTrigger value="provenance">Provenance</TabsTrigger>
              <TabsTrigger value="raw">Raw</TabsTrigger>
            </TabsList>

            <div className="mt-6">
              <TabsContent value="overview">
                <OverviewTab dataset={dataset} ontologies={ontologies} />
              </TabsContent>
              <TabsContent value="score">
                <ScoreTab breakdownItems={breakdownItems} dataset={dataset} />
              </TabsContent>
              <TabsContent value="samples">
                <SamplesTab dataset={dataset} />
              </TabsContent>
              <TabsContent value="papers">
                <PapersTab dataset={dataset} />
              </TabsContent>
              <TabsContent value="similar">
                <SimilarTab loading={similar.isLoading} data={similar.data} />
              </TabsContent>
              <TabsContent value="reports">
                <ReportsTab datasetId={dataset.id} list={reports.data?.items ?? []} loading={reports.isLoading} />
              </TabsContent>
              <TabsContent value="notebooks">
                <NotebooksTab datasetId={dataset.id} list={notebooks.data?.items ?? []} loading={notebooks.isLoading} />
              </TabsContent>
              <TabsContent value="provenance">
                <ProvenanceTab dataset={dataset} reports={reports.data?.items ?? []} />
              </TabsContent>
              <TabsContent value="raw">
                <RawTab dataset={dataset} />
              </TabsContent>
            </div>
          </Tabs>
        </section>
      </div>
    </div>
  );
}

/* ============================================================
 * Header
 * ============================================================ */
function DatasetHeader({ dataset }: { dataset: import("@/lib/api-types").DatasetDetail }) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
        <code className="accession">{dataset.source}:{dataset.external_id}</code>
        {dataset.year ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <span className="num">{dataset.year}</span>
          </>
        ) : null}
        {dataset.data_type ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <Badge variant="accent">{dataset.data_type}</Badge>
          </>
        ) : null}
        {dataset.disease_category ? (
          <Badge variant="neutral">{dataset.disease_category}</Badge>
        ) : null}
      </div>
      <h1 className="text-[var(--text-3xl)] font-semibold leading-tight tracking-[var(--tracking-tight)]">
        {dataset.title}
      </h1>
      <div className="flex flex-wrap items-center gap-2 text-[var(--text-sm)] text-[var(--fg-secondary)]">
        {dataset.sample_count ? (
          <span className="inline-flex items-center gap-1">
            <span className="num">{dataset.sample_count}</span>
            samples
          </span>
        ) : null}
        {dataset.organism ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <span>{dataset.organism}</span>
          </>
        ) : null}
        {dataset.tissue ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <span>{dataset.tissue}</span>
          </>
        ) : null}
        {dataset.disease ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <span>{dataset.disease}</span>
          </>
        ) : null}
        {dataset.platform ? (
          <>
            <span className="text-[var(--fg-disabled)]">·</span>
            <span>{dataset.platform}</span>
          </>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2 pt-1">
        <SaveToCollectionButton datasetId={dataset.id} />
        <GenerateReportButton datasetId={dataset.id} />
        <GenerateNotebookButton datasetId={dataset.id} />
        {dataset.source_url ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            iconRight={<ExternalLinkIcon className="size-3.5" />}
          >
            <a href={dataset.source_url} target="_blank" rel="noopener noreferrer">
              View on {dataset.source}
            </a>
          </Button>
        ) : null}
        <MoreActionsMenu datasetId={dataset.id} />
      </div>
    </header>
  );
}

function SaveToCollectionButton({ datasetId }: { datasetId: string }) {
  const { data: collections } = useCollections();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" iconLeft={<BookmarkIcon className="size-3.5" />}>
          Save to collection
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2">
        <div className="px-2 py-1.5 text-[var(--text-2xs)] uppercase tracking-[var(--tracking-caps)] text-[var(--fg-tertiary)]">
          Save to…
        </div>
        {collections && collections.length > 0 ? (
          <div className="max-h-72 space-y-0.5 overflow-y-auto">
            {collections.map((c) => (
              <SaveRow key={c.id} collectionId={c.id} collectionName={c.name} datasetId={datasetId} />
            ))}
          </div>
        ) : (
          <p className="px-2 py-2 text-[var(--text-sm)] text-[var(--fg-tertiary)]">
            No collections yet. <Link href="/collections" className="text-[var(--accent-default)]">Create one</Link>.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

function SaveRow({ collectionId, collectionName, datasetId }: { collectionId: string; collectionName: string; datasetId: string }) {
  const save = useSaveDatasetToCollection(collectionId);
  return (
    <button
      type="button"
      onClick={() => save.mutate({ dataset_id: datasetId })}
      disabled={save.isPending || save.isSuccess}
      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--text-sm)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
    >
      <span className="truncate">{collectionName}</span>
      {save.isSuccess ? (
        <CheckCircle2Icon className="size-3.5 text-[var(--green-500)]" />
      ) : save.isPending ? (
        <Loader2Icon className="size-3.5 animate-spin" />
      ) : null}
    </button>
  );
}

function GenerateReportButton({ datasetId }: { datasetId: string }) {
  const gen = useGenerateReport();
  return (
    <Button
      size="sm"
      variant="ai"
      iconLeft={gen.isPending ? <Loader2Icon className="size-3.5 animate-spin" /> : <FileTextIcon className="size-3.5" />}
      onClick={() => gen.mutate({ dataset_id: datasetId })}
      disabled={gen.isPending}
    >
      {gen.isPending ? "Generating…" : "Generate report"}
    </Button>
  );
}

function GenerateNotebookButton({ datasetId }: { datasetId: string }) {
  const gen = useGenerateNotebook();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" iconLeft={<NotebookIcon className="size-3.5" />}>
          Notebook
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2">
        <div className="px-2 py-1.5 text-[var(--text-2xs)] uppercase tracking-[var(--tracking-caps)] text-[var(--fg-tertiary)]">
          Generate
        </div>
        {(["de", "qc", "scrna", "microbiome", "generic"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => gen.mutate({ dataset_id: datasetId, kind })}
            className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--text-sm)] capitalize hover:bg-[var(--bg-subtle)]"
            disabled={gen.isPending}
          >
            {kind}
            {gen.isPending ? <Loader2Icon className="size-3 animate-spin" /> : null}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function MoreActionsMenu({ datasetId }: { datasetId: string }) {
  const score = useMutation({
    mutationFn: () => apiClient.post(`/datasets/${datasetId}/score`),
  });
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="sm" variant="ghost" aria-label="More actions">
          <MoreHorizontalIcon className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-2">
        <button
          type="button"
          onClick={() => score.mutate()}
          className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[var(--text-sm)] hover:bg-[var(--bg-subtle)]"
        >
          {score.isPending ? <Loader2Icon className="size-3.5 animate-spin" /> : <RefreshCwIcon className="size-3.5" />}
          Recompute score
        </button>
        <Link
          href={`/compare?ds=${datasetId}`}
          className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-[var(--text-sm)] hover:bg-[var(--bg-subtle)]"
        >
          <PlayIcon className="size-3.5" />
          Add to compare
        </Link>
      </PopoverContent>
    </Popover>
  );
}

/* ============================================================
 * Score sidebar
 * ============================================================ */
function ScorePanel({
  dataset,
  breakdownItems,
}: {
  dataset: import("@/lib/api-types").DatasetDetail;
  breakdownItems: { key: string; label: string; value: number; weight: number; rationale: string | null }[];
}) {
  return (
    <div className="card-shell p-4">
      <div className="flex flex-col items-center gap-3">
        <ScoreRadial value={dataset.opportunity_score} size={160} components={breakdownItems} />
        <div className="text-center">
          <p className="overline">Opportunity score</p>
          {dataset.difficulty_score !== null ? (
            <p className="mt-1 text-[var(--text-xs)] text-[var(--fg-tertiary)]">
              Reanalysis difficulty <span className="num font-medium text-[var(--fg-secondary)]">{Math.round(dataset.difficulty_score)}</span>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
 * Tabs
 * ============================================================ */
function OverviewTab({ dataset, ontologies }: { dataset: import("@/lib/api-types").DatasetDetail; ontologies: { id: string; ontology: string; label: string }[] }) {
  return (
    <div className="space-y-6">
      <section>
        <h2 className="overline mb-2">Summary</h2>
        {dataset.summary ? (
          <p className="text-[var(--text-md)] leading-[var(--leading-relaxed)] text-[var(--fg-secondary)]">
            {dataset.summary}
          </p>
        ) : (
          <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">No summary available.</p>
        )}
        {dataset.embedding_provider && dataset.embedding_model && dataset.embedded_at ? (
          <div className="mt-3">
            <ProvenanceBadge
              provider={dataset.embedding_provider}
              model={dataset.embedding_model}
              generatedAt={dataset.embedded_at}
            />
          </div>
        ) : null}
      </section>

      {ontologies.length > 0 ? (
        <section>
          <h2 className="overline mb-2">Ontology terms</h2>
          <OntologyChips terms={ontologies} />
        </section>
      ) : null}

      {dataset.suggested_analyses.length > 0 ? (
        <section>
          <h2 className="overline mb-2">Suggested analyses</h2>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {dataset.suggested_analyses.map((a) => (
              <li
                key={a}
                className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] px-3 py-2 text-[var(--text-sm)] text-[var(--fg-secondary)]"
              >
                {a}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {dataset.why_interesting ? (
        <section>
          <h2 className="overline mb-2">Why this matters</h2>
          <MarkdownContent source={dataset.why_interesting} />
        </section>
      ) : null}

      {dataset.score_explanation ? (
        <section className="card-shell p-4">
          <h2 className="overline mb-2">Score explanation</h2>
          <pre className="whitespace-pre-wrap font-sans text-[var(--text-sm)] text-[var(--fg-secondary)]">
            {dataset.score_explanation}
          </pre>
        </section>
      ) : null}

      <ExplainSection datasetId={dataset.id} />
    </div>
  );
}

function ExplainSection({ datasetId }: { datasetId: string }) {
  const explain = useExplainDataset(datasetId);
  return (
    <section className="card-shell p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 text-[var(--text-md)] font-semibold tracking-[var(--tracking-snug)]">
          <SparklesIcon className="size-4 text-[var(--ai-default)]" strokeWidth={1.75} />
          Narrative explanation
        </h2>
        <Button
          size="sm"
          variant={explain.data ? "outline" : "ai"}
          onClick={() => explain.mutate({})}
          iconLeft={explain.isPending ? <Loader2Icon className="size-3 animate-spin" /> : <SparklesIcon className="size-3" />}
        >
          {explain.isPending ? "Generating…" : explain.data ? "Re-generate" : "Generate"}
        </Button>
      </header>
      {explain.data ? (
        <div className="space-y-3">
          <ProvenanceBadge
            provider={explain.data.provider}
            model={explain.data.model}
            generatedAt={new Date().toISOString()}
            seed={explain.data.seed}
          />
          <MarkdownContent source={explain.data.explanation} />
        </div>
      ) : (
        <p className="text-[var(--text-sm)] text-[var(--fg-tertiary)]">
          Optional 3–4 paragraph LLM analysis. Output is provenance-tagged and clearly marked.
        </p>
      )}
    </section>
  );
}

function ScoreTab({
  breakdownItems,
  dataset,
}: {
  breakdownItems: { key: string; label: string; value: number; weight: number; rationale: string | null }[];
  dataset: import("@/lib/api-types").DatasetDetail;
}) {
  return (
    <div className="space-y-6">
      <ScoreBreakdown finalScore={dataset.opportunity_score ?? 0} items={breakdownItems} />
      <p className="text-[var(--text-xs)] text-[var(--fg-tertiary)]">
        Formula version <code className="accession">{dataset.score_breakdowns[0]?.formula_version ?? "v1"}</code>{" "}
        · weights calibrated against ground-truth labels.{" "}
        <a
          href="https://github.com/metaomix/metaomix/blob/main/docs/scoring.md"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent-default)] hover:underline"
        >
          Read methodology
        </a>
      </p>
    </div>
  );
}

function SamplesTab({ dataset }: { dataset: import("@/lib/api-types").DatasetDetail }) {
  const [showMatrix, setShowMatrix] = useState(true);
  return (
    <div className="space-y-5">
      {showMatrix ? (
        <SampleMatrix datasetId={dataset.id} caption={`Sample × feature heatmap for ${dataset.source}:${dataset.external_id}`} />
      ) : null}
      <div className="flex items-center justify-between">
        <h3 className="text-[var(--text-md)] font-semibold">Per-sample table</h3>
        <Button size="sm" variant="ghost" onClick={() => setShowMatrix((v) => !v)}>
          {showMatrix ? "Hide heatmap" : "Show heatmap"}
        </Button>
      </div>
      {dataset.samples.length === 0 ? (
        <EmptyState
          title="No sample-level metadata yet"
          description="When the per-sample table is ingested it will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)]">
          <table className="w-full text-[var(--text-sm)]">
            <thead className="bg-[var(--bg-subtle)] text-[var(--fg-tertiary)]">
              <tr>
                <th className="px-3 py-2 text-left">ID</th>
                <th className="px-3 py-2 text-left">Title</th>
                <th className="px-3 py-2 text-left">Tissue</th>
                <th className="px-3 py-2 text-left">Cell type</th>
                <th className="px-3 py-2 text-left">Condition</th>
              </tr>
            </thead>
            <tbody>
              {dataset.samples.slice(0, 200).map((s) => (
                <tr key={s.id} className="border-t border-[var(--border-subtle)]">
                  <td className="accession px-3 py-2">{s.external_id}</td>
                  <td className="px-3 py-2">{s.title ?? "—"}</td>
                  <td className="px-3 py-2">{s.tissue ?? "—"}</td>
                  <td className="px-3 py-2">{s.cell_type ?? "—"}</td>
                  <td className="px-3 py-2">{s.condition ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function PapersTab({ dataset }: { dataset: import("@/lib/api-types").DatasetDetail }) {
  if (dataset.papers.length === 0) {
    return (
      <EmptyState
        title="No linked papers yet"
        description="Once PubMed cross-references are resolved, they appear here."
      />
    );
  }
  const timeline = dataset.papers
    .filter((p) => p.year)
    .map((p) => ({
      year: p.year!,
      citations: p.citations_count,
      label: p.title.slice(0, 40),
      kind: "original" as const,
    }));
  return (
    <div className="space-y-6">
      {timeline.length > 0 ? (
        <section>
          <h3 className="overline mb-3">Citation timeline (cumulative)</h3>
          <CitationTimeline points={timeline} />
        </section>
      ) : null}
      <section>
        <h3 className="overline mb-3">Paper × dataset graph</h3>
        <PaperGraph
          dataset={{
            id: dataset.id,
            label: `${dataset.source}:${dataset.external_id}`,
            category: dataset.disease_category ?? "other",
          }}
          papers={dataset.papers.map((p) => ({
            id: p.id,
            pmid: p.pmid,
            title: p.title,
            year: p.year,
            citations: p.citations_count,
            relation: "mentions",
          }))}
        />
      </section>
    </div>
  );
}

function SimilarTab({ loading, data }: { loading: boolean; data: import("@/lib/api-types").SimilarPapersResponse | undefined }) {
  if (loading) return <Skeleton className="h-32 w-full" />;
  if (!data || data.items.length === 0) {
    return (
      <EmptyState
        title="No semantic neighbours yet"
        description={
          data?.reason === "dataset_not_embedded"
            ? "Run /datasets/embed-all to compute embeddings."
            : "No similar papers were found in the index."
        }
      />
    );
  }
  return (
    <ul className="space-y-2">
      {data.items.map((item) => (
        <li
          key={item.paper_id}
          className="flex items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3"
        >
          <div className="min-w-0">
            <div className="text-[var(--text-sm)] font-medium leading-tight line-clamp-2">{item.title}</div>
            <div className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
              {item.journal ?? "—"} · {item.year ?? "—"} · {item.citations_count} citations · PMID {item.pmid}
            </div>
          </div>
          <ScoreBadge value={Math.round(item.similarity * 100)} />
        </li>
      ))}
    </ul>
  );
}

function ReportsTab({
  datasetId,
  list,
  loading,
}: {
  datasetId: string;
  list: import("@/lib/api-types").ReportListItem[];
  loading: boolean;
}) {
  if (loading) return <Skeleton className="h-24 w-full" />;
  if (list.length === 0) {
    return (
      <EmptyState
        title="No reports for this dataset"
        description="Generate a narrative report from the action bar above."
        actions={<GenerateReportButton datasetId={datasetId} />}
      />
    );
  }
  return (
    <ul className="space-y-2">
      {list.map((r) => (
        <li key={r.id}>
          <Link
            href={`/reports/${r.id}`}
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3 hover:bg-[var(--bg-subtle)]"
          >
            <div className="min-w-0">
              <div className="truncate font-medium">{r.title}</div>
              <div className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                {r.provider} · {r.model} · {new Date(r.created_at).toLocaleString()}
              </div>
            </div>
            <Badge variant="ai">Report</Badge>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NotebooksTab({
  datasetId,
  list,
  loading,
}: {
  datasetId: string;
  list: import("@/lib/api-types").NotebookListItem[];
  loading: boolean;
}) {
  if (loading) return <Skeleton className="h-24 w-full" />;
  if (list.length === 0) {
    return (
      <EmptyState
        title="No notebooks for this dataset"
        description="Generate a starter notebook (DE / QC / scRNA / microbiome / generic)."
        actions={<GenerateNotebookButton datasetId={datasetId} />}
      />
    );
  }
  return (
    <ul className="space-y-2">
      {list.map((n) => (
        <li
          key={n.id}
          className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3"
        >
          <div className="min-w-0">
            <div className="truncate font-medium">{n.title}</div>
            <div className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
              <Badge variant="accent">{n.kind}</Badge>
              <span className="ml-2">{n.cell_count} cells · {new Date(n.created_at).toLocaleString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/notebook/${n.id}`}
              className="text-[var(--text-sm)] text-[var(--accent-default)] hover:underline"
            >
              Open
            </Link>
            <a
              href={`/api/v1/notebooks/${n.id}/download`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--text-sm)] text-[var(--fg-tertiary)] hover:text-[var(--fg-primary)]"
            >
              .ipynb
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ProvenanceTab({
  dataset,
  reports,
}: {
  dataset: import("@/lib/api-types").DatasetDetail;
  reports: import("@/lib/api-types").ReportListItem[];
}) {
  const events: { kind: string; at: string; provider: string; model: string }[] = [];
  if (dataset.embedded_at && dataset.embedding_provider && dataset.embedding_model) {
    events.push({
      kind: "Embedding",
      at: dataset.embedded_at,
      provider: dataset.embedding_provider,
      model: dataset.embedding_model,
    });
  }
  for (const r of reports) {
    events.push({ kind: "Report", at: r.created_at, provider: r.provider, model: r.model });
  }
  if (events.length === 0) {
    return (
      <EmptyState title="No provenance events" description="No AI-generated artifacts attached to this dataset yet." />
    );
  }
  return (
    <ol className="relative ml-3 space-y-3 border-l border-[var(--border-subtle)] pl-4">
      {events
        .sort((a, b) => +new Date(b.at) - +new Date(a.at))
        .map((e, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-[21px] top-2 size-2 rounded-full bg-[var(--accent-default)]" />
            <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-sm)] font-medium">{e.kind}</span>
                <span className="num text-[var(--text-xs)] text-[var(--fg-tertiary)]">
                  {new Date(e.at).toLocaleString()}
                </span>
              </div>
              <ProvenanceBadge provider={e.provider} model={e.model} generatedAt={e.at} />
            </div>
          </li>
        ))}
    </ol>
  );
}

function RawTab({ dataset }: { dataset: import("@/lib/api-types").DatasetDetail }) {
  return (
    <div className="space-y-3">
      <h3 className="overline inline-flex items-center gap-2">
        <CodeIcon className="size-3" strokeWidth={1.75} />
        metadata_normalized + sample preview
      </h3>
      <JsonViewer
        data={{
          source: dataset.source,
          external_id: dataset.external_id,
          stable_id: dataset.stable_id,
          score_components: dataset.score_breakdowns[0]?.components ?? null,
          metadata_normalized: dataset,
        }}
        initiallyExpanded
      />
    </div>
  );
}

/* ============================================================
 * Loading skeleton
 * ============================================================ */
function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}

function parseOntologyTag(tag: string): { id: string; ontology: string; label: string } | null {
  const match = tag.match(/^(MeSH|Mondo|HPO|EFO|UMLS|DOID|UBERON|CL|OBI):(.+)$/i);
  if (!match || !match[1] || !match[2]) return null;
  return { ontology: match[1].toUpperCase(), id: match[2], label: match[2] };
}
