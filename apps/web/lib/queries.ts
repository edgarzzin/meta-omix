"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { apiClient } from "@/lib/api-client";
import type {
  DatasetListItem,
  DatasetStats,
  OnboardingState,
  ProviderSettingsRead,
  RecommendedModel,
  SearchResponse,
  SecretRead,
  SystemStatus,
  TaskAccepted,
  TaskStatus,
} from "@/lib/api-types";

export const queryKeys = {
  systemStatus: ["system", "status"] as const,
  onboarding: ["system", "onboarding"] as const,
  recommendedModels: ["ollama", "recommended"] as const,
  installedModels: ["ollama", "models"] as const,
  datasets: (page: number, size: number) => ["datasets", page, size] as const,
  datasetStats: ["datasets", "stats"] as const,
  search: (body: unknown) => ["search", body] as const,
  task: (id: string | null) => ["task", id] as const,
  providers: ["settings", "providers"] as const,
};

export function useSystemStatus(opts?: { refetchInterval?: number }) {
  return useQuery<SystemStatus>({
    queryKey: queryKeys.systemStatus,
    queryFn: () => apiClient.get<SystemStatus>("/system/status"),
    refetchInterval: opts?.refetchInterval ?? 15_000,
    staleTime: 5_000,
  });
}

export function useOnboardingState(opts?: { refetchInterval?: number }) {
  return useQuery<OnboardingState>({
    queryKey: queryKeys.onboarding,
    queryFn: () => apiClient.get<OnboardingState>("/system/onboarding"),
    refetchInterval: opts?.refetchInterval ?? 8_000,
  });
}

export function useRecommendedModels() {
  return useQuery<RecommendedModel[]>({
    queryKey: queryKeys.recommendedModels,
    queryFn: () => apiClient.get<RecommendedModel[]>("/ollama/registry/recommended"),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useDatasetStats() {
  return useQuery<DatasetStats>({
    queryKey: queryKeys.datasetStats,
    queryFn: () => apiClient.get<DatasetStats>("/datasets/stats"),
    refetchInterval: 30_000,
  });
}

export function useTask(
  taskId: string | null,
  opts?: { onComplete?: (t: TaskStatus) => void },
) {
  // `refetchInterval` is a pure scheduler — DO NOT trigger side-effects from
  // it. Previously this called `opts?.onComplete?.(data)` inside the interval
  // function, which fired on every cache-tick once `ready=true` and produced a
  // setState loop in any consumer (e.g. IngestionWizard's pending-task chain),
  // tripping React error #185.
  //
  // We schedule the side-effect from a separate effect that fires exactly
  // once per task completion via a ref guard.
  const query = useQuery<TaskStatus>({
    queryKey: queryKeys.task(taskId),
    queryFn: () => apiClient.get<TaskStatus>(`/tasks/${taskId}`),
    enabled: !!taskId,
    refetchInterval: (q) => {
      const data = q.state.data;
      if (data?.ready) return false;
      return 1500;
    },
  });

  const firedRef = useRef<string | null>(null);
  const onCompleteRef = useRef(opts?.onComplete);
  useEffect(() => {
    onCompleteRef.current = opts?.onComplete;
  }, [opts?.onComplete]);

  useEffect(() => {
    if (!taskId) {
      firedRef.current = null;
      return;
    }
    const data = query.data;
    if (data?.ready && firedRef.current !== taskId) {
      firedRef.current = taskId;
      onCompleteRef.current?.(data);
    }
  }, [taskId, query.data]);

  return query;
}

export function useProviders() {
  return useQuery<ProviderSettingsRead>({
    queryKey: queryKeys.providers,
    queryFn: () => apiClient.get<ProviderSettingsRead>("/settings/providers"),
  });
}

export function useTriggerIngestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { term: string; max_results?: number }) =>
      apiClient.post<TaskAccepted>("/datasets/ingest", {
        source: "GEO",
        term: vars.term,
        max_results: vars.max_results ?? 100,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.onboarding });
      qc.invalidateQueries({ queryKey: queryKeys.systemStatus });
    },
  });
}

export function useTriggerIngestionBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { terms: string[]; max_results_per_term?: number }) =>
      apiClient.post<TaskAccepted>("/datasets/ingest-batch", {
        terms: vars.terms,
        max_results_per_term: vars.max_results_per_term ?? 100,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.onboarding });
    },
  });
}

export function useTriggerScoreAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<TaskAccepted>("/datasets/score-all"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.onboarding });
      qc.invalidateQueries({ queryKey: queryKeys.systemStatus });
    },
  });
}

export function useTriggerEmbedAll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiClient.post<TaskAccepted>("/datasets/embed-all"),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.onboarding });
      qc.invalidateQueries({ queryKey: queryKeys.systemStatus });
    },
  });
}

export function useDeleteOllamaModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      apiClient.post<{ deleted: string }>("/ollama/models/delete", { name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.systemStatus });
    },
  });
}

export function useSearch(body: unknown, enabled: boolean) {
  return useQuery<SearchResponse>({
    queryKey: queryKeys.search(body),
    queryFn: () => apiClient.post<SearchResponse>("/search", body),
    enabled,
    staleTime: 30_000,
  });
}

export function useDatasets(page: number, pageSize: number) {
  return useQuery<{ items: DatasetListItem[]; meta: { total: number; total_pages: number } }>({
    queryKey: queryKeys.datasets(page, pageSize),
    queryFn: () =>
      apiClient.get(`/datasets?page=${page}&page_size=${pageSize}`),
  });
}

export function useCreateSecret() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      domain: string;
      label: string;
      value: string;
      extra?: Record<string, unknown>;
    }) =>
      apiClient.post<SecretRead>("/settings/providers", {
        domain: vars.domain,
        label: vars.label,
        value: vars.value,
        extra: vars.extra ?? {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.providers }),
  });
}

export function useDeleteSecret() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<void>(`/settings/providers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.providers }),
  });
}

export function useTestSecret() {
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ ok: boolean; detail: string | null; latency_ms: number | null }>(
        `/settings/providers/${id}/test`
      ),
  });
}

interface CollectionItemRecord {
  id: string;
  position: number;
  note: string | null;
  dataset: { id: string; source: string; external_id: string; title: string };
}

interface CollectionDetailRecord {
  id: string;
  items: CollectionItemRecord[];
}

/* ============================================================
 * Sessão 3 — additional hooks
 * ============================================================ */

export interface OpportunitiesView {
  top_this_week: import("@/lib/api-types").DatasetListItem[];
  rising_areas: { category: string; count: number; avg_score: number }[];
  large_underexplored: import("@/lib/api-types").DatasetListItem[];
  score_distribution: { bin: string; count: number }[];
  recent_activity: {
    dataset_id: string;
    title: string;
    source: string;
    external_id: string;
    activity: string;
    timestamp: string;
  }[];
}

export function useOpportunities(limit = 12) {
  return useQuery<OpportunitiesView>({
    queryKey: ["datasets", "opportunities", limit] as const,
    queryFn: () => apiClient.get<OpportunitiesView>(`/datasets/opportunities?limit=${limit}`),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useDataset(id: string | null) {
  return useQuery<import("@/lib/api-types").DatasetDetail>({
    queryKey: ["dataset", id] as const,
    queryFn: () => apiClient.get(`/datasets/${id}`),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useSimilarPapers(id: string | null, limit = 20) {
  return useQuery<import("@/lib/api-types").SimilarPapersResponse>({
    queryKey: ["dataset", id, "similar-papers", limit] as const,
    queryFn: () => apiClient.get(`/datasets/${id}/similar-papers?limit=${limit}`),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}

export function useExplainDataset(id: string) {
  return useMutation({
    mutationFn: (vars: { locale?: string; style?: string }) =>
      apiClient.post<{
        dataset_id: string;
        explanation: string;
        provider: string;
        model: string;
        seed: number | null;
        elapsed_ms: number;
      }>(`/datasets/${id}/explain`, vars ?? {}),
  });
}

export function useCompareDatasets() {
  return useMutation({
    mutationFn: (vars: { dataset_ids: string[] }) =>
      apiClient.post<{
        datasets: {
          dataset_id: string;
          title: string;
          source: string;
          external_id: string;
          opportunity_score: number | null;
          difficulty_score: number | null;
          sample_count: number;
          citations_count: number;
          organism: string | null;
          disease: string | null;
          data_type: string | null;
        }[];
        components: {
          key: string;
          label: string;
          weight: number;
          values: (number | null)[];
        }[];
      }>("/datasets/compare", vars),
  });
}

export function useCollections() {
  return useQuery<import("@/lib/api-types").CollectionRead[]>({
    queryKey: ["collections"] as const,
    queryFn: () => apiClient.get("/collections"),
    staleTime: 60_000,
  });
}

export function useCollection(id: string | null) {
  return useQuery<import("@/lib/api-types").CollectionDetail>({
    queryKey: ["collection", id] as const,
    queryFn: () => apiClient.get(`/collections/${id}`),
    enabled: !!id,
  });
}

export function useReports(params?: { dataset_id?: string; provider?: string; page_size?: number }) {
  const qs = new URLSearchParams();
  if (params?.dataset_id) qs.set("dataset_id", params.dataset_id);
  if (params?.provider) qs.set("provider", params.provider);
  qs.set("page_size", String(params?.page_size ?? 100));
  return useQuery<{ items: import("@/lib/api-types").ReportListItem[]; meta: { total: number; total_pages: number } }>({
    queryKey: ["reports", params] as const,
    queryFn: () => apiClient.get(`/reports?${qs.toString()}`),
    staleTime: 30_000,
  });
}

export function useReport(id: string | null) {
  return useQuery<import("@/lib/api-types").ReportRead>({
    queryKey: ["report", id] as const,
    queryFn: () => apiClient.get(`/reports/${id}`),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}

export function useGenerateReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { dataset_id: string; style?: string; locale?: string; provider?: string; model?: string; seed?: number }) =>
      apiClient.post<import("@/lib/api-types").ReportRead>("/reports", vars),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["reports"] });
    },
  });
}

export function useNotebooks(params?: { dataset_id?: string; kind?: string; page_size?: number }) {
  const qs = new URLSearchParams();
  if (params?.dataset_id) qs.set("dataset_id", params.dataset_id);
  if (params?.kind) qs.set("kind", params.kind);
  qs.set("page_size", String(params?.page_size ?? 100));
  return useQuery<{ items: import("@/lib/api-types").NotebookListItem[]; meta: { total: number; total_pages: number } }>({
    queryKey: ["notebooks", params] as const,
    queryFn: () => apiClient.get(`/notebooks?${qs.toString()}`),
    staleTime: 30_000,
  });
}

export function useGenerateNotebook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { dataset_id: string; kind: string; parameters?: Record<string, unknown> }) =>
      apiClient.post<import("@/lib/api-types").NotebookListItem>("/notebooks/generate", {
        dataset_id: vars.dataset_id,
        kind: vars.kind,
        parameters: vars.parameters ?? {},
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notebooks"] }),
  });
}

export function useAuditLog(params?: { event_prefix?: string; limit?: number }) {
  const qs = new URLSearchParams();
  if (params?.event_prefix) qs.set("event_prefix", params.event_prefix);
  qs.set("limit", String(params?.limit ?? 200));
  return useQuery<import("@/lib/api-types").AuditEntryRead[]>({
    queryKey: ["audit", params] as const,
    queryFn: () => apiClient.get(`/settings/audit?${qs.toString()}`),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useAssignmentsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: Array<{ task: string; provider: string; model?: string | null }>) =>
      apiClient.put("/settings/providers/assignments", vars),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.providers }),
  });
}

export function useExportConfig() {
  return useMutation({
    mutationFn: () => apiClient.get<{ version: number; providers: unknown[]; assignments: Record<string, unknown> }>("/settings/export.json"),
  });
}

export function useImportConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { version: number; providers: unknown[]; assignments: Record<string, unknown> }) =>
      apiClient.post<{ created_placeholders: number }>("/settings/import", payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.providers }),
  });
}

export function useCollectionMutations(collectionId: string) {
  const qc = useQueryClient();
  const reorder = useMutation({
    mutationFn: (dataset_ids: string[]) =>
      apiClient.put<void>(`/collections/${collectionId}/order`, { dataset_ids }),
    onError: () => qc.invalidateQueries({ queryKey: ["collection", collectionId] }),
  });
  const removeItem = useMutation({
    mutationFn: (dataset_id: string) =>
      apiClient.delete<void>(`/collections/${collectionId}/items/${dataset_id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["collection", collectionId] }),
  });
  const remove = useMutation({
    mutationFn: () => apiClient.delete<void>(`/collections/${collectionId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["collections"] }),
  });
  return { reorder, removeItem, remove };
}

export function useEmbedAll() {
  return useMutation({
    mutationFn: () => apiClient.post<TaskAccepted>("/datasets/embed-all"),
  });
}

export function useEmbedPapersAll() {
  return useMutation({
    mutationFn: () => apiClient.post<TaskAccepted>("/datasets/embed-papers"),
  });
}

export function useScoreAll() {
  return useMutation({
    mutationFn: () => apiClient.post<TaskAccepted>("/datasets/score-all"),
  });
}

/* ============================================================
 * Sessão 4 — Wave B/C/D/E hooks
 * ============================================================ */

export interface SourceStatus {
  name: string;
  tier: 1 | 2 | 3;
  description: string;
  healthy: boolean;
  last_sync: string | null;
  records_total: number;
  error_rate_24h: number;
  circuit_open: boolean;
}

export function useSourcesStatus() {
  return useQuery<SourceStatus[]>({
    queryKey: ["sources", "status"] as const,
    queryFn: () => apiClient.get<SourceStatus[]>("/sources/status"),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export interface TimeseriesPoint {
  date: string;
  value: number;
}

export interface TimeseriesResponse {
  metric: string;
  days: number;
  points: TimeseriesPoint[];
}

export function useDatasetTimeseries(
  metric: "total" | "scored" | "embedded",
  days = 30,
) {
  return useQuery<TimeseriesResponse>({
    queryKey: ["datasets", "stats", "timeseries", metric, days] as const,
    queryFn: () =>
      apiClient.get<TimeseriesResponse>(
        `/datasets/stats/timeseries?metric=${metric}&days=${days}`,
      ),
    staleTime: 5 * 60_000,
  });
}

export interface AiMetrics {
  chat_calls_24h: number;
  chat_success_rate: number | null;
  chat_latency_p95_ms: number | null;
  fallback_rate: number | null;
  embedding_cache_hit_rate: number | null;
  by_provider: Record<string, Record<string, number>>;
}

export function useAiMetrics() {
  return useQuery<AiMetrics>({
    queryKey: ["operations", "ai", "metrics"] as const,
    queryFn: () => apiClient.get<AiMetrics>("/operations/ai/metrics"),
    refetchInterval: 30_000,
  });
}

export interface FlowerHealth {
  healthy: boolean;
  url: string;
  external_url: string;
  detail: string | null;
  latency_ms: number | null;
}

export function useFlowerHealth() {
  return useQuery<FlowerHealth>({
    queryKey: ["health", "flower"] as const,
    queryFn: () => apiClient.get<FlowerHealth>("/health/flower"),
    staleTime: 5_000,
    refetchInterval: 30_000,
  });
}

export interface PipelineRun {
  id: string;
  kind: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  snakemake_log_url: string | null;
  params: Record<string, unknown>;
}

export function usePipelineRuns(kind?: string, limit = 100) {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  params.set("limit", String(limit));
  return useQuery<PipelineRun[]>({
    queryKey: ["pipelines", "runs", kind, limit] as const,
    queryFn: () => apiClient.get<PipelineRun[]>(`/pipelines/runs?${params}`),
    staleTime: 30_000,
  });
}

export function useSaveDatasetToCollection(collectionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { dataset_id: string; note?: string }) =>
      apiClient.post<{ id: string }>(`/collections/${collectionId}/items`, vars),
    // FE-POLISH-013 — optimistic update: insert a placeholder row immediately,
    // then reconcile with the server response.
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ["collection", collectionId] });
      const previous = qc.getQueryData<CollectionDetailRecord>(["collection", collectionId]);
      qc.setQueryData<CollectionDetailRecord | undefined>(
        ["collection", collectionId],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: [
              ...old.items,
              {
                id: `optimistic-${vars.dataset_id}`,
                position: old.items.length,
                note: vars.note ?? null,
                dataset: {
                  id: vars.dataset_id,
                  source: "?",
                  external_id: "?",
                  title: "Saving…",
                },
              },
            ],
          };
        },
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(["collection", collectionId], ctx.previous);
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["collection", collectionId] }),
  });
}
