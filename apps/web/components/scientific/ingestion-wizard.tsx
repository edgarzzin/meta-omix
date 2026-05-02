"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ActivityIcon,
  CheckCircle2,
  CompassIcon,
  ChevronRight,
  DatabaseIcon,
  FileTextIcon,
  Plus,
  RefreshCwIcon,
  SearchIcon,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

import { apiClient } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TaskProgress } from "@/components/scientific/task-progress";
import type { DatasetStats } from "@/lib/api-types";
import { queryKeys } from "@/lib/queries";
import {
  useTriggerEmbedAll,
  useTriggerIngestionBatch,
  useTriggerScoreAll,
} from "@/lib/queries";
import { cn, formatNumber } from "@/lib/utils";

const SUGGESTED_AREAS: { id: string; label: string; term: string; category: string }[] = [
  { id: "alzheimer", label: "Alzheimer's disease", term: "alzheimer disease", category: "neurodegeneration" },
  { id: "parkinson", label: "Parkinson's disease", term: "parkinson disease", category: "neurodegeneration" },
  { id: "depression", label: "Major depression", term: "major depressive disorder", category: "psychiatry" },
  { id: "autism", label: "Autism spectrum", term: "autism spectrum disorder", category: "psychiatry" },
  { id: "lupus", label: "Systemic lupus", term: "systemic lupus erythematosus", category: "autoimmune" },
  { id: "ms", label: "Multiple sclerosis", term: "multiple sclerosis", category: "autoimmune" },
  { id: "diabetes", label: "Type 2 diabetes", term: "type 2 diabetes", category: "metabolic" },
  { id: "obesity", label: "Obesity", term: "obesity", category: "metabolic" },
  { id: "lung-cancer", label: "Lung cancer", term: "lung cancer", category: "oncology" },
  { id: "breast-cancer", label: "Breast cancer", term: "breast cancer", category: "oncology" },
  { id: "colorectal", label: "Colorectal cancer", term: "colorectal cancer", category: "oncology" },
  { id: "leukemia", label: "Leukemia", term: "leukemia", category: "oncology" },
  { id: "covid", label: "COVID-19", term: "covid-19", category: "infectious" },
  { id: "tuberculosis", label: "Tuberculosis", term: "tuberculosis", category: "infectious" },
  { id: "ibd", label: "IBD / Crohn's", term: "inflammatory bowel disease", category: "autoimmune" },
  { id: "gut-microbiome", label: "Gut microbiome", term: "gut microbiome", category: "microbiome" },
  { id: "aging", label: "Aging", term: "aging", category: "aging" },
];

export function IngestionWizard({
  onTaskStarted,
}: {
  onTaskStarted?: (taskId: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [customTerm, setCustomTerm] = useState("");
  const [maxResults, setMaxResults] = useState<number>(100);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  const ingestBatch = useTriggerIngestionBatch();
  const scoreAll = useTriggerScoreAll();
  const embedAll = useTriggerEmbedAll();

  const [pendingScoreId, setPendingScoreId] = useState<string | null>(null);
  const [pendingEmbedId, setPendingEmbedId] = useState<string | null>(null);

  // Snapshot of dataset counts when this run started, to compute deltas after.
  const [baseline, setBaseline] = useState<DatasetStats | null>(null);
  const [pipelineDoneAt, setPipelineDoneAt] = useState<number | null>(null);
  const [submittedTerms, setSubmittedTerms] = useState<string[]>([]);

  // Live stats — refetches frequently while pipeline is active so the user
  // can see datasets / scores / embeddings flowing in real time, then once
  // every 30s afterward.
  const isRunning =
    ingestBatch.isPending ||
    !!activeTaskId ||
    !!pendingScoreId ||
    !!pendingEmbedId;
  const stats = useQuery<DatasetStats>({
    queryKey: queryKeys.datasetStats,
    queryFn: () => apiClient.get<DatasetStats>("/datasets/stats"),
    refetchInterval: isRunning ? 2000 : 30_000,
    staleTime: 1000,
  });

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function addCustom() {
    const t = customTerm.trim();
    if (!t) return;
    if (selected.includes(t)) return;
    setSelected((prev) => [...prev, t]);
    setCustomTerm("");
  }

  function removeTerm(id: string) {
    setSelected((prev) => prev.filter((x) => x !== id));
  }

  const terms = selected.map((id) => {
    const known = SUGGESTED_AREAS.find((a) => a.id === id);
    return known ? known.term : id;
  });

  async function handleStart() {
    if (terms.length === 0) {
      toast.error("Pick at least one area or enter a custom term.");
      return;
    }
    try {
      // Snapshot current stats so we can show "+N datasets / +M scored / +K
      // embedded" once the pipeline completes.
      try {
        const snapshot = await apiClient.get<DatasetStats>("/datasets/stats");
        setBaseline(snapshot);
      } catch {
        setBaseline(null);
      }
      setPipelineDoneAt(null);
      setSubmittedTerms(terms);
      const r = await ingestBatch.mutateAsync({ terms, max_results_per_term: maxResults });
      setActiveTaskId(r.task_id);
      onTaskStarted?.(r.task_id);
      toast.success(`Ingestion started · ${terms.length} term(s)`);
    } catch (err) {
      toast.error(`Failed to start: ${(err as Error).message}`);
    }
  }

  const handleAfterIngestion = useCallback(
    async (success: boolean) => {
      if (!success) return;
      try {
        const s = await scoreAll.mutateAsync();
        setPendingScoreId(s.task_id);
        const e = await embedAll.mutateAsync();
        setPendingEmbedId(e.task_id);
        toast.success("Scoring + embeddings queued");
      } catch (err) {
        toast.error(`Failed to start follow-up: ${(err as Error).message}`);
      }
    },
    [scoreAll, embedAll],
  );

  const handleEmbedComplete = useCallback((success: boolean) => {
    if (success) {
      setPipelineDoneAt(Date.now());
    }
  }, []);

  function startNewRun() {
    setActiveTaskId(null);
    setPendingScoreId(null);
    setPendingEmbedId(null);
    setPipelineDoneAt(null);
    setBaseline(null);
    setSubmittedTerms([]);
    setSelected([]);
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-6 p-6">
        <div className="space-y-2">
          <h3 className="text-[var(--text-lg)] font-semibold">
            Build your dataset index
          </h3>
          <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
            Pick research areas. We'll fetch GEO records, link PubMed papers, compute
            citation counts via iCite, normalize metadata, and trigger scoring +
            embeddings. No CLI.
          </p>
        </div>

        <section>
          <Label className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
            Suggested areas
          </Label>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGGESTED_AREAS.map((a) => {
              const active = selected.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggle(a.id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[var(--radius-full)] border px-3 py-1 text-[var(--text-xs)] transition-colors",
                    active
                      ? "border-[var(--accent-default)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-default)] text-[var(--fg-default)] hover:bg-[var(--bg-subtle)]"
                  )}
                >
                  {active ? <span className="text-[var(--accent-default)]">✓</span> : null}
                  {a.label}
                  <span className="text-[var(--fg-subtle)]">·</span>
                  <span className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
                    {a.category}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Custom term</Label>
            <div className="flex gap-2">
              <Input
                value={customTerm}
                onChange={(e) => setCustomTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustom();
                  }
                }}
                placeholder="e.g. glioblastoma RNA-seq"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addCustom}
                iconLeft={<Plus className="size-3.5" />}
              >
                Add
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Max records per term</Label>
            <Select
              value={String(maxResults)}
              onValueChange={(v) => setMaxResults(Number(v))}
            >
              <SelectTrigger>
                <SelectValue placeholder="100" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">25 (quick test)</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100 (recommended)</SelectItem>
                <SelectItem value="200">200</SelectItem>
                <SelectItem value="500">500 (slow)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </section>

        {selected.length > 0 ? (
          <section className="space-y-2">
            <Label className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
              Will ingest
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {selected.map((id) => {
                const known = SUGGESTED_AREAS.find((a) => a.id === id);
                return (
                  <Badge key={id} variant="accent" className="gap-1">
                    {known ? known.label : id}
                    <button
                      type="button"
                      onClick={() => removeTerm(id)}
                      aria-label={`Remove ${id}`}
                      className="rounded-[var(--radius-full)] hover:bg-black/10"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          <Button
            onClick={handleStart}
            loading={ingestBatch.isPending}
            disabled={selected.length === 0}
            iconLeft={<Sparkles className="size-4" />}
            iconRight={<ChevronRight className="size-4" />}
          >
            Run ingestion
          </Button>
          <span className="text-[var(--text-xs)] text-[var(--fg-muted)]">
            ~{selected.length * Math.min(maxResults, 100) * 2.5}s estimated
          </span>
        </div>

        {activeTaskId ? (
          <section className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-default)] p-4">
            <div className="flex items-center gap-2 text-[var(--text-sm)] font-medium">
              <ActivityIcon className="size-4 text-[var(--accent-default)]" />
              Pipeline progress
            </div>
            <TaskProgress
              taskId={activeTaskId}
              tone="ai"
              label="Ingesting GEO records and linking PubMed papers…"
              successLabel="Ingestion complete."
              onComplete={handleAfterIngestion}
            />
            {pendingScoreId ? (
              <TaskProgress
                taskId={pendingScoreId}
                tone="default"
                label="Computing Opportunity Scores…"
                successLabel="All datasets scored."
              />
            ) : null}
            {pendingEmbedId ? (
              <TaskProgress
                taskId={pendingEmbedId}
                tone="ai"
                label="Generating embeddings (PubMedBERT)…"
                successLabel="Embeddings ready. Semantic search enabled."
                onComplete={handleEmbedComplete}
              />
            ) : null}
          </section>
        ) : null}

        {pipelineDoneAt && stats.data ? (
          <PipelineCompletionCard
            stats={stats.data}
            baseline={baseline}
            terms={submittedTerms}
            onReset={startNewRun}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function PipelineCompletionCard({
  stats,
  baseline,
  terms,
  onReset,
}: {
  stats: DatasetStats;
  baseline: DatasetStats | null;
  terms: string[];
  onReset: () => void;
}) {
  const dIngested = baseline ? stats.total - baseline.total : null;
  const dScored = baseline ? stats.scored - baseline.scored : null;
  const dEmbedded = baseline ? stats.embedded - baseline.embedded : null;

  return (
    <section className="space-y-4 rounded-[var(--radius-md)] border border-[var(--accent-default)] bg-[var(--accent-soft-bg)] p-5">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="size-5 shrink-0 text-[var(--accent-default)]" />
        <div className="flex-1 space-y-1">
          <h4 className="text-[var(--text-md)] font-semibold text-[var(--fg-default)]">
            Pipeline complete — your local index is ready
          </h4>
          <p className="text-[var(--text-sm)] text-[var(--fg-muted)]">
            {terms.length === 1
              ? `"${terms[0]}" is now indexed, scored, and embedded.`
              : `${terms.length} terms are now indexed, scored, and embedded.`}{" "}
            You can now search semantically, browse opportunities, or generate
            reports.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <CompletionStat
          label="Datasets indexed"
          value={stats.total}
          delta={dIngested}
          tone="default"
        />
        <CompletionStat
          label="Scored"
          value={stats.scored}
          delta={dScored}
          tone="default"
        />
        <CompletionStat
          label="Embedded"
          value={stats.embedded}
          delta={dEmbedded}
          tone="ai"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--accent-default)]/30 pt-3">
        <Button asChild variant="default" iconLeft={<CompassIcon className="size-3.5" />}>
          <Link href="/opportunities">Browse opportunities</Link>
        </Button>
        <Button asChild variant="outline" iconLeft={<SearchIcon className="size-3.5" />}>
          <Link
            href={`/search?${new URLSearchParams({
              q: terms[0] ?? "",
              sort_by: "opportunity_score",
              sort_order: "desc",
            }).toString()}`}
          >
            Search "{terms[0] ?? "all"}"
          </Link>
        </Button>
        <Button asChild variant="outline" iconLeft={<DatabaseIcon className="size-3.5" />}>
          <Link href="/search?sort_by=opportunity_score&sort_order=desc">
            All datasets
          </Link>
        </Button>
        <Button asChild variant="ghost" iconLeft={<FileTextIcon className="size-3.5" />}>
          <Link href="/reports">Generate a report</Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          iconLeft={<RefreshCwIcon className="size-3.5" />}
          className="ml-auto"
        >
          Run another
        </Button>
      </div>
    </section>
  );
}

function CompletionStat({
  label,
  value,
  delta,
  tone,
}: {
  label: string;
  value: number;
  delta: number | null;
  tone: "default" | "ai";
}) {
  return (
    <div className="rounded-[var(--radius-sm)] bg-[var(--bg-default)] px-3 py-2">
      <div className="text-[var(--text-2xs)] uppercase tracking-[var(--tracking-wide)] text-[var(--fg-subtle)]">
        {label}
      </div>
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            "font-mono text-[var(--text-xl)] font-semibold tabular-nums text-[var(--fg-default)]",
            tone === "ai" && "text-[var(--ai-soft-fg)]",
          )}
        >
          {formatNumber(value)}
        </span>
        {delta !== null && delta > 0 ? (
          <span className="font-mono text-[var(--text-xs)] tabular-nums text-[var(--accent-default)]">
            +{formatNumber(delta)}
          </span>
        ) : null}
      </div>
    </div>
  );
}
