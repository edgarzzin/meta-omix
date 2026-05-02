export interface DatasetListItem {
  id: string;
  source: string;
  external_id: string;
  stable_id: string;
  title: string;
  summary_excerpt: string | null;
  organism: string | null;
  disease: string | null;
  disease_category: string | null;
  tissue: string | null;
  data_type: string | null;
  year: number | null;
  sample_count: number;
  citations_count: number;
  opportunity_score: number | null;
  difficulty_score: number | null;
  why_interesting: string | null;
  tags: string[];
}

export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface SearchResponse {
  items: DatasetListItem[];
  meta: PageMeta;
  facets: Array<{ field: string; values: Array<{ value: string; count: number }> }>;
  query: Record<string, unknown>;
  used_semantic: boolean;
  elapsed_ms: number;
}

export interface ProvenanceMeta {
  provider: string;
  model: string;
  task: string;
  seed: number | null;
  prompt_hash: string | null;
  response_hash: string | null;
  generated_at: string;
  fallback_used: boolean;
  fallback_reason: string | null;
}

export interface ReportRead {
  id: string;
  dataset_id: string;
  title: string;
  body_markdown: string;
  summary: string | null;
  provenance: ProvenanceMeta;
  sections: Record<string, unknown>;
  created_at: string;
}

export interface ProviderSummary {
  domain: string;
  name: string;
  description: string;
  docs_url: string | null;
  configured: boolean;
  is_local: boolean;
  supported_tasks: string[];
}

export interface ProviderSettingsRead {
  providers: ProviderSummary[];
  assignments: Array<{ task: string; provider: string; model?: string | null }>;
  defaults: Record<string, string>;
  network_status: "online" | "offline" | "degraded";
}

export interface SecretRead {
  id: string;
  domain: string;
  label: string;
  masked_hint: string | null;
  is_active: boolean;
  extra: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  rotated_at: string | null;
  last_used_at: string | null;
}

export interface ServiceHealth {
  name: string;
  healthy: boolean;
  detail: string | null;
  latency_ms: number | null;
}

export interface OllamaModel {
  name: string;
  size_bytes: number;
  digest: string | null;
  parameter_size: string | null;
  family: string | null;
  quantization: string | null;
  modified_at: string | null;
}

export interface IndexStats {
  datasets_total: number;
  datasets_scored: number;
  datasets_embedded: number;
  papers_total: number;
  reports_total: number;
  byok_active: number;
}

export interface SystemStatus {
  api: ServiceHealth;
  database: ServiceHealth;
  redis: ServiceHealth;
  minio: ServiceHealth;
  ollama: ServiceHealth;
  ollama_models: OllamaModel[];
  active_chat_model: string | null;
  active_embed_model: string | null;
  embeddings_backend: string;
  embeddings_model: string;
  stats: IndexStats;
  network_status: "online" | "offline" | "degraded";
  checked_at: string;
}

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  status: "done" | "ready" | "blocked" | "in_progress";
  cta_label: string | null;
  cta_href: string | null;
}

export interface OnboardingState {
  completed: boolean;
  next_step_id: string | null;
  steps: OnboardingStep[];
}

export interface RecommendedModel {
  name: string;
  tier: "minimum" | "balanced" | "advanced" | "flagship" | "embedding";
  label: string;
  description: string;
  size_gb: number;
  ram_gb_min: number;
  ram_gb_recommended: number;
  capabilities: string[];
  is_default: boolean;
}

export interface DatasetStats {
  total: number;
  scored: number;
  embedded: number;
  by_source: Record<string, number>;
  by_data_type: Record<string, number>;
  by_disease_category: Record<string, number>;
  avg_opportunity: number | null;
  score_distribution: Array<{
    bin: string;
    low: number;
    high: number;
    count: number;
  }>;
}

export interface TaskStatus {
  task_id: string;
  state:
    | "PENDING"
    | "QUEUED"
    | "STARTED"
    | "PROGRESS"
    | "SUCCESS"
    | "FAILURE"
    | "REVOKED"
    | "RETRY";
  ready: boolean;
  successful: boolean | null;
  progress: number | null;
  message: string | null;
  result: unknown;
  error: string | null;
}

export interface TaskAccepted {
  task_id: string;
  status: string;
  queue?: string;
  model?: string;
}

export interface MasterPasswordStatus {
  source:
    | "master_password"
    | "os_keychain"
    | "ephemeral"
    | "master_password_required"
    | "unknown";
  is_ready: boolean;
  has_master_password_set: boolean;
  has_keyring_available: boolean;
  secrets_count: number;
}

export interface MasterPasswordOperationResult {
  success: boolean;
  secrets_rewrapped: number;
  detail: string | null;
}

export interface DatasetDetail extends DatasetListItem {
  summary: string | null;
  platform: string | null;
  raw_data_available: boolean;
  processed_data_available: boolean;
  papers_derived_count: number;
  sample_score: number | null;
  metadata_quality_score: number | null;
  underexploration_score: number | null;
  disease_relevance_score: number | null;
  data_type_score: number | null;
  recency_score: number | null;
  score_explanation: string | null;
  why_underexplored: string | null;
  suggested_analyses: string[];
  limitations: string | null;
  source_url: string | null;
  raw_files_url: string | null;
  embedding_model: string | null;
  embedding_provider: string | null;
  embedded_at: string | null;
  indexed_at: string | null;
  created_at: string;
  updated_at: string;
  samples: DatasetSample[];
  papers: DatasetPaper[];
  score_breakdowns: ScoreBreakdownEntry[];
}

export interface DatasetSample {
  id: string;
  external_id: string;
  title: string | null;
  organism: string | null;
  tissue: string | null;
  cell_type: string | null;
  condition: string | null;
  treatment: string | null;
  age: string | null;
  sex: string | null;
}

export interface DatasetPaper {
  id: string;
  pmid: string;
  doi: string | null;
  title: string;
  abstract: string | null;
  journal: string | null;
  year: number | null;
  authors: string[];
  mesh_terms: string[];
  citations_count: number;
  relative_citation_ratio: number | null;
}

export interface ScoreBreakdownEntry {
  id: string;
  sample_score: number;
  metadata_quality_score: number;
  underexploration_score: number;
  disease_relevance_score: number;
  data_type_score: number;
  recency_score: number;
  final_score: number;
  weights: Record<string, number>;
  components: Record<string, ScoreComponentEntry>;
  explanation: string | null;
  formula_version: string;
  computed_at: string;
}

export interface ScoreComponentEntry {
  raw_value: number;
  normalized_score: number;
  weight: number;
  weighted_contribution: number;
  rationale: string;
}

export interface SimilarPaper {
  paper_id: string;
  pmid: string;
  title: string;
  year: number | null;
  journal: string | null;
  citations_count: number;
  similarity: number;
}

export interface SimilarPapersResponse {
  items: SimilarPaper[];
  reason?: string;
}

export interface CollectionRead {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  item_count: number;
}

export interface CollectionItem {
  id: string;
  position: number;
  note: string | null;
  dataset: {
    id: string;
    source: string;
    external_id: string;
    title: string;
    opportunity_score: number | null;
    disease: string | null;
  };
}

export interface CollectionDetail extends Omit<CollectionRead, "item_count"> {
  items: CollectionItem[];
}

export interface ReportListItem {
  id: string;
  dataset_id: string;
  title: string;
  summary: string | null;
  provider: string;
  model: string;
  created_at: string;
}

export interface NotebookListItem {
  id: string;
  dataset_id: string;
  title: string;
  kind: string;
  cell_count: number;
  preview_cell_source: string | null;
  storage_key: string;
  created_at: string;
}

export interface AuditEntryRead {
  id: string;
  event: string;
  actor: string | null;
  target_type: string | null;
  target_id: string | null;
  payload: Record<string, unknown>;
  success: boolean;
  message: string | null;
  created_at: string;
}

export interface OpportunitiesResponse {
  top_this_week: DatasetListItem[];
  rising_areas: Array<{ category: string; count: number; avg_score: number }>;
  large_underexplored: DatasetListItem[];
  score_distribution: Array<{ bin: string; count: number }>;
  recent_activity: Array<{
    dataset_id: string;
    title: string;
    source: string;
    external_id: string;
    activity: string;
    timestamp: string;
  }>;
}
