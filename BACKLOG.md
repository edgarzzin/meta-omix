# BACKLOG.md — Trabalho restante (atômico, priorizado, mensurável)

> **Documento canônico do que falta entregar para METAOMIX atingir paridade com [`metaomix-project.md`](./metaomix-project.md), [`STACK.md`](./STACK.md) e [`FRONTEND.md`](./FRONTEND.md).**
>
> Este arquivo é a **única fonte de verdade** para o backlog. Toda decisão de "fazer agora vs. depois" deve referenciar um ID daqui. Items concluídos não saem do arquivo — recebem `status: done` + commit hash.

---

## Como ler

| Campo | Significado |
|---|---|
| **ID** | Identificador atômico estável. Formato `<ÁREA>-<DOMÍNIO>-<NNN>`. Não reusar números após delete. |
| **Status** | `todo` · `in_progress` · `blocked` · `done` |
| **Prio** | `P0` (bloqueador MVP) · `P1` (v0.2) · `P2` (v0.3+) · `P3` (futuro) |
| **Esforço** | `S` < 1d · `M` 1-3d · `L` 1-2w · `XL` 2w+ |
| **Depende** | Lista de IDs que devem completar antes |
| **AC** | Critério de aceitação — frase verificável |

**Princípio:** todo item tem 1 critério único e binário. Se você não consegue escrever um teste/curl/screenshot que prove "feito", o item está mal escrito.

---

## Sumário por seção

| §  | Área | P0 abertos | P1 abertos | P2 | P3 | Total restante |
|---:|------|---:|---:|---:|---:|------:|
| 1  | Backend — Ingestão | 0 | 0 | 4 | 2 | 6 |
| 2  | Backend — Scoring & validação | 0 | 0 | 3 | 2 | 5 |
| 3  | Backend — IA / NLP | 0 | 0 | 4 | 1 | 5 |
| 4  | Backend — BYOK & Settings | 0 | 0 | 3 | 1 | 4 |
| 5  | Backend — Storage, infra, jobs | 0 | 0 | 4 | 2 | 6 |
| 6  | Frontend — Componentes científicos | 0 | 0 | 5 | 1 | 6 |
| 7  | Frontend — Páginas e fluxos | 0 | 0 | 5 | 2 | 7 |
| 8  | Frontend — Polish, motion, a11y | 0 | 0 | 4 | 2 | 6 |
| 9  | Pipelines bioinformáticos | 0 | 0 | 4 | 3 | 7 |
| 10 | Qualidade — testes & CI | 0 | 0 | 4 | 1 | 5 |
| 11 | Observabilidade & ops | 0 | 0 | 4 | 2 | 6 |
| 12 | Distribuição & lançamento | 0 | 0 | 4 | 3 | 7 |
| 13 | Documentação & comunidade | 0 | 0 | 6 | 4 | 10 |
| 14 | Ciência — validação do método | 0 | 0 | 2 | 2 | 4 |
| 15 | Extensões pós-MVP (`metaomix-project.md` §23) | 0 | 0 | 0 | 5 | 5 |
| 19 | Frontend rebuild — Sessão 3 (`done`) | 0 | 0 | 0 | 0 | 0 |
| 20 | Gaps detectados na Sessão 3 (`done` — Sessão 4) | 0 | 0 | 13 | 0 | 13 |
| 21 | Bug-fixes pós-deploy Sessão 3 (`done`) | 0 | 0 | 0 | 0 | 0 |
| 22 | Roadmap Sessão 4 (meta — não conta como itens) | — | — | — | — | — |
|    | **Total abertos** | **0** | **0** | **65** | **33** | **98** |

DOC-011 foi recategorizado de P1 para P2 conforme `docs/adr/0004-doc-011-recategorization.md` (Sessão 4 / Onda H), elevando §13 para 6 P2. Todos os 34 itens P1 do §20 foram fechados nas ondas A–G da Sessão 4.

> Foco do roadmap desta sessão: **completar todos os P0 + 6 P1 selecionados**. Lista de prioridade prática no fim do documento (§16).
>
> **Status (sessão 2026-05-01 #2):** todos os **62 P1** abertos foram fechados nesta sessão (Wave 1–12). Total de itens P1 ainda abertos: **0**. SCI-002 marcado como `superseded by BE-SCORE-010` conforme §17.5; delta Bayesian-opt entregue em `apps/api/app/scripts/calibrate_weights_bayesian.py`. DOC-011 ficou em `in_progress` (infra completa, aguardando gravação humana — ver §G). Cobertura backend mantém-se ≥ 80% sob `--cov-fail-under=80` com novos suites em `tests/test_ena_client.py`, `tests/test_expression_atlas_client.py`, `tests/test_open_targets_client.py`, `tests/test_hca_client.py`, `tests/test_byok_providers.py`, `tests/test_provider_fallback.py`, `tests/test_embedding_cache.py`, `tests/test_metadata_quality_v2.py`, `tests/test_scoring_properties.py`, `tests/test_api_key_middleware.py`, `tests/test_duckdb_engine.py`, `tests/test_backup_postgres.py`. Frontend ganhou Vitest config com threshold ≥ 60% e suites em `tests/utils.test.ts`, `tests/score-radial.test.tsx`, `tests/citation-timeline.test.tsx`, `tests/ontology-chips.test.tsx`. Storybook 8 + axe-core + Lighthouse CI integrados; Playwright E2E cobre 5 fluxos. Próxima janela: P2 (51 itens abertos) — sessão 3.
>
> **Status (sessão 2026-05-02 #4 — Fechamento P1):** todas as 8 ondas A–H concluídas. **34 P1** do §20 fechados (foundation primitivas + density-aware + 6 novas primitivas Drawer/HoverCard/ContextMenu/RangeSlider/MultiSelect/SearchableCombobox; openapi-typescript codegen real com job CI; discover refinement com hover preview pane + grid/table toggle + j/k nav + infinite scroll; novos endpoints backend `/sources/status` (ADR-0003), `/datasets/stats/timeseries`, `/events/ingestion` SSE, `/operations/ai/metrics`, `/health/flower`, `/pipelines/runs` com migration `e5j6k7l8m9n0_pipeline_runs`; PaperGraph + DagViewer com React Flow lazy-loaded; Snakefile parser + 6 testes; Score reveal animation 480ms; Monaco notebook viewer; Notebooks kind filter; BYOK domain switcher react-hook-form + Zod; Storage SegmentedSwitch 7 backends + warning; Models 3 presets + per-task selector; bundle-budget script + job CI; virtualização TanStack Virtual em /search > 200 itens). **DOC-011** recategorizado para P2 em `docs/adr/0004-doc-011-recategorization.md`. Suite vitest 68/68 passando, threshold 70%; 12 specs Playwright (5 originais + 7 novos: save-collection, reorder, generate-report, generate-notebook, compare-3, set-models, sources-sync); visual regression cobre todas as 22 rotas; CI ganhou jobs `codegen-check`, `bundle-budget`, `e2e-playwright`, `visual-regression`; Lighthouse a11y/perf cobre 25 caminhos. Total de P1 abertos: **0**. Próxima janela: P2 (65 itens — 51 originais + 13 do §20.9 + DOC-011).
>
> **Status (sessão 2026-05-02 #3 — Frontend rebuild completo):** sessão dedicada exclusivamente ao frontend. **32 itens novos** criados e fechados na seção §19 (7 Foundation + 3 Discover + 2 Workspace + 2 Analysis + 5 Operations + 4 Settings + 9 Componentes). **22 rotas** em produção, todas respondendo HTTP 200 com docker compose up. Modal command palette reescrito padrão Raycast/Linear (top-anchor, footer hint bar, items densos com selected accent-bar). Sidebar reestruturada em 4 eixos (Discover/Workspace/Analysis/Operations) + Settings. Topbar com breadcrumb dinâmico, status semáforo, density+theme toggles, keyboard-shortcuts modal `?`. Componentes novos: KpiCard, Sparkline, StatusDot, JsonViewer, MarkdownContent, GlobalProgressBar, DensityToggle, ScrollRestoration. `lib/queries.ts` ganhou 18 hooks (`useOpportunities`, `useDataset`, `useExplainDataset`, `useCompareDatasets`, `useCollections`, `useGenerateReport`, `useGenerateNotebook`, `useAuditLog`, `useAssignmentsMutation`, `useExportConfig`, `useImportConfig`, etc.). 9 bug-fixes pós-deploy: breadcrumb que prefetchava 404 em `/dataset`/`/notebook`, Ollama 404 com auto-resolve para modelo instalado (`qwen3:8b`), sample-matrix SVG fallback sem matplotlib, UnicodeEncodeError em Content-Disposition (sanitização ASCII), DialogContent missing DialogTitle (a11y), focus-ring vazando do input do cmdk (filtro CSS global por `input/textarea/[cmdk-input]:focus-visible`). **47 itens novos identificados como gaps** estão catalogados em §20 — **34 P1** (foundation, discover, workspace, analysis, operations, settings, QA, performance) + **13 P2** (refinamentos visuais não bloqueantes). Inclui: openapi-typescript codegen real (`FE-GAP-010`), hover preview pane em /search (`FE-GAP-020`), DAG viewer React Flow real para pipelines (`FE-GAP-040`), BYOK domain switcher dinâmico (`FE-GAP-060`), Storybook stories para os 8 componentes novos (`FE-GAP-070`), visual regression baseline para todas as 22 rotas (`FE-GAP-071`), Vitest threshold 70% (`FE-GAP-072`), 12 fluxos Playwright (`FE-GAP-073`), Lighthouse a11y bloqueante (`FE-GAP-074`), bundle audit (`FE-GAP-080`). **17 bug-fixes pós-deploy** catalogados em §21 (`FE-BUG-010` a `FE-BUG-026`). **Próxima janela:** §22 — Sessão 4 (8 ondas A–H, fecha todos os 34 P1 do §20 + DOC-011 humano).

---

## §1. Backend — Ingestão de dados

### 1.1. Fontes Tier 1 — completar

- **`BE-INGEST-001`** · `done` · — GEO + PubMed + iCite via Entrez. Implementado em `apps/api/app/services/ingestion/{geo,pubmed,icite,service}.py`.

### 1.2. Fontes Tier 2 — escopo MVP

- **`BE-INGEST-010`** · `done` · — Cliente **SRA** via NCBI E-utilities (db=sra). Implementado em `apps/api/app/services/ingestion/sra.py`; CLI `metaomix-cli ingest sra --term`; cross-reference para GSE via `elink dbfrom=sra db=gds`; testes mockados com respx em `tests/test_sra_client.py`.
- **`BE-INGEST-011`** · `done` · — Cliente **Zenodo** em `apps/api/app/services/ingestion/zenodo.py`; normaliza `community`, `keywords`, `creators`; CLI `metaomix-cli ingest zenodo`; testes mockados em `tests/test_zenodo_client.py`.
- **`BE-INGEST-012`** · `done` · — Cliente **Europe PMC** em `apps/api/app/services/ingestion/europepmc.py`; PubMedClient cai automaticamente em Europe PMC quando NCBI retorna 429; teste de fallback em `tests/test_pubmed_fallback.py`.

### 1.3. Fontes Tier 3 — escopo v0.3

- **`BE-INGEST-020`** · `done` · — Cliente **ENA** em `apps/api/app/services/ingestion/ena.py` (Portal API, suporte a `PRJEB`/`ERX` + busca free-text); upsert em `IngestionService.ingest_ena_term`; CLI `metaomix-cli ingest ena --term PRJEB12345`; testes em `tests/test_ena_client.py`.
- **`BE-INGEST-021`** · `done` · — Cliente **HCA Data Portal** Azul em `apps/api/app/services/ingestion/hca.py` (project UUID + busca); preserva organ/disease/library_construction em `metadata_normalized`; CLI `metaomix-cli ingest hca`; testes em `tests/test_hca_client.py`.
- **`BE-INGEST-022`** · `done` · — Cliente **Expression Atlas** em `apps/api/app/services/ingestion/expression_atlas.py`; `data_type='RNA-seq processed'`, `raw_files_url=<gxa>/experiments-content/{acc}/static/data`; testes em `tests/test_expression_atlas_client.py`.
- **`BE-INGEST-023`** · `done` · — Cliente **Open Targets** GraphQL em `apps/api/app/services/ingestion/open_targets.py`; `IngestionService.enrich_with_open_targets` popula `metadata_normalized.open_targets.associations[*].genetic_score`; testes em `tests/test_open_targets_client.py`.
- **`BE-INGEST-024`** · `todo` · `P2` · `M`. **Reactome** ContentService. AC: cache local de pathways; populated em `pathway_index` (nova tabela).
- **`BE-INGEST-025`** · `todo` · `P2` · `S`. **UniProt** REST. AC: lookup gene→protein para `gene_index`.
- **`BE-INGEST-026`** · `todo` · `P2` · `S`. **ArrayExpress / BioStudies**. AC: idem GEO; cobertura de microarray legacy.
- **`BE-INGEST-027`** · `todo` · `P2` · `M`. **Figshare**. AC: idem Zenodo; metadata DOI.

### 1.4. Pipeline de ingestão — robustez

- **`BE-INGEST-030`** · `done` · — Refresh noturno via task `app.workers.tasks.ingestion.refresh_stale_datasets` + RedBeat schedule `refresh-stale-datasets-nightly`; `IngestionService.refresh_existing_datasets` em `service.py`; métrica `metaomix_ingestion_records_total{kind='refresh'}` instrumentada.
- **`BE-INGEST-031`** · `done` · — Circuit breaker por fonte em `apps/api/app/services/ingestion/circuit_breaker.py` (fail_threshold=5, reset=1h); registra `audit_logs.event='source_circuit_open'` ao abrir e métrica `metaomix_circuit_breaker_open`; integrado em todas as rotas de ingestão (`ingest_geo_term`/`sra_term`/`zenodo_term`/`ena_term`/`expression_atlas_term`/`hca_term`).
- **`BE-INGEST-032`** · `todo` · `P3` · `S`. **Bulk export** GEO via FTP (`miniml.tar.gz`) para datasets > 1k samples. AC: download paralelo + parse com `geoparse` em chunks; mais rápido que Entrez para grandes.
- **`BE-INGEST-033`** · `todo` · `P3` · `M`. **Webhook receiver** para sources que pushem (futuro). AC: `POST /api/v1/ingest/webhook/{source}` com HMAC verification.

---

## §2. Backend — Scoring & validação

### 2.1. Refinamento da fórmula v1

- **`BE-SCORE-001`** · `done` · — Engine v1 com 6 componentes ponderados.
- **`BE-SCORE-010`** · `done` · — Calibração via grid search com regularização L2 contra prior em `apps/api/app/scripts/calibrate_weights.py`; Pearson r=0.92, Spearman r=0.90 contra ground-truth provisional; pesos regenerados em `apps/api/app/services/scoring/weights.py`; metodologia em `docs/adr/0001-scoring-weights-v1.md`.
- **`BE-SCORE-011`** · `done` · — `Dataset.difficulty_score` populado pelo `ScoringService.score_dataset`; engine em `apps/api/app/services/scoring/difficulty.py`; documentação em `docs/scoring.md §2`; testes em `tests/test_difficulty.py`.

### 2.2. Explicabilidade

- **`BE-SCORE-020`** · `done` · — Endpoint `POST /api/v1/datasets/{id}/explain` em `apps/api/app/routes/datasets.py`; constrói prompt determinístico, chama `provider_registry.summarize_with_fallback` (carrega metadata `fallback_used`/`fallback_reason`), retorna `ExplainResponse` com `provider`/`model`/`seed`/`elapsed_ms` para o `<ProvenanceBadge>`.
- **`BE-SCORE-021`** · `done` · — `DatasetStatsOut.score_distribution` adicionado em `routes/datasets.py` (10 bins de 0..100); cada `ScoreHistogramBin` carrega `bin`/`low`/`high`/`count`; tipo TypeScript `DatasetStats.score_distribution` espelha o backend.
- **`BE-SCORE-022`** · `done` · — `POST /api/v1/datasets/compare` em `routes/datasets.py`: aceita até 10 UUIDs, retorna `CompareResponse(datasets=[...], components=[...])` com cada `CompareComponent` carregando `key`/`label`/`weight`/`values[]`.
- **`BE-SCORE-023`** · `todo` · `P2` · `M`. **Rank percentile** dentro do mesmo `disease_category`. AC: cada Dataset ganha `score_percentile_in_category` (0–100).

### 2.3. Métricas auxiliares

- **`BE-SCORE-030`** · `done` · — Metadata Quality v2 em `apps/api/app/services/scoring/metadata_quality_v2.py` (10 fields ponderados, soma 1.0; penalty curve `100 * raw^0.7`; bonuses estruturais); `metadata_quality_score` em `components.py` delega ao novo módulo; ADR em `docs/adr/0002-metadata-quality-v2.md`; testes em `tests/test_metadata_quality_v2.py`.
- **`BE-SCORE-031`** · `todo` · `P2` · `M`. **Underexploration via embeddings**. AC: usa similaridade de embedding entre dataset e papers para detectar reutilização semântica (não só citação direta).
- **`BE-SCORE-032`** · `todo` · `P2` · `S`. **Re-score automático** quando metadata muda (signal). AC: trigger Postgres → Celery task → recompute.
- **`BE-SCORE-033`** · `todo` · `P3` · `M`. **Score versioning**. AC: dataset preserva score histórico; UI mostra timeline de mudanças.

---

## §3. Backend — IA / NLP

### 3.1. Embeddings

- **`BE-AI-001`** · `done` · — `LocalEmbeddingsProvider` com sentence-transformers + fallback Ollama.
- **`BE-AI-010`** · `done` · — Tasks `embed_paper`/`embed_papers_all` em `apps/api/app/workers/tasks/ai.py`; endpoint REST `POST /api/v1/datasets/embed-papers`; busca de similaridade dataset↔paper em `GET /api/v1/datasets/{id}/similar-papers` usando pgvector cosine; índice HNSW adicionado pela migration `b2g3h4i5j6k7`.
- **`BE-AI-011`** · `done` · — Coluna `embedding_text_hash` em `Dataset` e `Paper` (migration `c3h4i5j6k7l8`); `embed_all`/`embed_papers_all` em `workers/tasks/ai.py` calculam SHA1 do texto e pulam embeddings cujo hash não mudou; flag `force=True` força re-embed.
- **`BE-AI-012`** · `done` · — `EmbeddingCache` em `apps/api/app/ai/embedding_cache.py` (Redis MGET/SET, chave `metaomix:emb:{model}:{sha1}`, TTL 30d); `provider_registry.embed_with_fallback(use_cache=True)` consulta antes do provider e armazena hits/misses (métrica `metaomix_embedding_cache_events_total`); testes em `tests/test_embedding_cache.py`.

### 3.2. Provedores cloud BYOK

- **`BE-AI-020`** · `done` · — Anthropic, OpenAI, Groq, OpenAI-compatible.
- **`BE-AI-021`** · `done` · — `MistralProvider` em `apps/api/app/ai/providers/mistral.py` (chat + embed via `api.mistral.ai/v1`); registry trata `ai.mistral`; testes em `tests/test_byok_providers.py`.
- **`BE-AI-022`** · `done` · — `GeminiProvider` em `apps/api/app/ai/providers/gemini.py` (Google Generative Language API com `system_instruction` + `embedContent`); registry trata `ai.gemini`; testes em `tests/test_byok_providers.py`.
- **`BE-AI-023`** · `done` · — `BedrockProvider` em `apps/api/app/ai/providers/bedrock.py` (boto3 `bedrock-runtime` via `anyio.to_thread`; suporta família Anthropic/Llama/genérica; resolve credenciais via `extra.aws_access_key_id/aws_secret_access_key/region_name`); registry trata `ai.bedrock`.
- **`BE-AI-024`** · `done` · — `AzureOpenAIProvider` em `apps/api/app/ai/providers/azure_openai.py`; aceita `endpoint`+`deployment_name`+`embed_deployment_name`+`api_version` via `UserSecret.extra`; testes em `tests/test_byok_providers.py`.
- **`BE-AI-025`** · `done` · — `CohereProvider` em `apps/api/app/ai/providers/cohere.py` (chat v2 + embed multilingue + `rerank()` retornando `[(idx, score)]`); registry trata `ai.cohere`; testes em `tests/test_byok_providers.py`.
- **`BE-AI-026`** · `todo` · `P2` · `S`. **Voyage AI** (embeddings biomédicos premium).
- **`BE-AI-027`** · `todo` · `P2` · `S`. **Together / DeepInfra / Fireworks** (OpenAI-compatible já cobre — mas adicionar presets).

### 3.3. Saídas estruturadas e NER

- **`BE-AI-030`** · `done` · — Wrapper `extract(text, response_model)` provider-agnóstico em `apps/api/app/ai/structured.py`; usa system prompt com schema JSON, valida com Pydantic, faz 1 retry de "repair" em caso de validation error; helper `extract_batch` para iteração.
- **`BE-AI-031`** · `done` · — Pipeline scispacy + UMLS linker em `apps/api/app/ai/ner/scispacy_pipeline.py`; `BiomedicalEntity(cui, mention, start, end, type, confidence)`; `extract_entities` (sync) e `extract_entities_async` (anyio.to_thread); lazy load de `en_core_sci_lg` + EntityLinker UMLS com cache em `~/.local/share/metaomix/hf-cache`.
- **`BE-AI-032`** · `todo` · `P2` · `M`. **gilda** para grounding rápido (sem UMLS local).
- **`BE-AI-033`** · `todo` · `P2` · `M`. **Mondo / HPO / EFO / OBI / CL / UBERON** ontologias com `pyobo` + `oaklib`. AC: `Dataset.ontology_terms` populado com IDs canônicos; UI mostra `<OntologyChips>`.
- **`BE-AI-034`** · `todo` · `P3` · `S`. **Disease translation PT-BR ↔ EN** via UMLS bilingual (para i18n científico).

---

## §4. Backend — BYOK & Settings

- **`BE-BYOK-001`** · `done` · — AES-GCM 256, OS keychain ou Argon2id, CRUD encryption.
- **`BE-BYOK-010`** · `done` · — `MasterKeyManager` expandido com `set_master_password`, `rotate_master_password`, `adopt_key`; endpoints REST `/settings/master-password`, `/master-password/rotate`, `/master-password/verify`; modal blocking + form de rotação em `apps/web/components/scientific/master-password-modal.tsx`; rotação re-encripta todos os secrets via `SettingsStore.rewrap_all`.
- **`BE-BYOK-011`** · `done` · — `record_secret_event` em `apps/api/app/settings_store/audit.py` invocado por `SettingsStore.add_secret/update_secret/delete_secret/reveal` (eventos `secret.created/updated/rotated/deleted/used`) + endpoint `/settings/providers/{id}/test` (`tested`) + `/settings/export.json` e `/settings/import` (`exported`/`imported`); endpoint `GET /settings/audit?event_prefix=secret.` lista entradas para a UI.
- **`BE-BYOK-012`** · `done` · — `POST /settings/providers/{id}/test` em `routes/settings_api.py` cronometra `provider.health_check()` com `time.perf_counter` e devolve `latency_ms` real; resultado é gravado em `audit_logs` com `payload.latency_ms`.
- **`BE-BYOK-013`** · `done` · — `ChatResponse.fallback_used`/`fallback_reason`/`preferred_provider` em `apps/api/app/ai/providers/base.py`; `provider_registry._exec_with_fallback` marca os campos quando cai para um provider secundário; testes em `tests/test_provider_fallback.py`.
- **`BE-BYOK-014`** · `done` · — `GET /api/v1/settings/export.json` retorna `{providers, assignments}` sem secrets; `POST /api/v1/settings/import` cria `UserSecret` placeholders inativos (`is_active=false`) para que o usuário paste novas chaves; eventos auditados.
- **`BE-BYOK-015`** · `done` · — `PUT /api/v1/settings/providers/assignments` em `routes/settings_api.py` persiste `{summarize: {provider, model}, embed: {...}, report: {...}}` sob domínio sintético `app.assignments`; lido via `SettingsStore.repo.get_active_for_domain('app.assignments')`.
- **`BE-BYOK-020`** · `todo` · `P2` · `M`. **Storage backends BYOK**: AWS S3, R2, B2, Azure Blob, GCS. AC: usuário muda backend em UI; arquivos novos vão para destino; existing migration via task assíncrona.
- **`BE-BYOK-021`** · `todo` · `P2` · `M`. **Email transacional**: SMTP, Resend, SES, SendGrid. AC: BYOK ativa template de email para alertas de novos datasets.
- **`BE-BYOK-022`** · `todo` · `P2` · `M`. **Webhook**: Slack, Discord, Pushover, ntfy. AC: notificação quando `score > X` ou nova ingestão completa.
- **`BE-BYOK-030`** · `todo` · `P3` · `S`. **PGP** para usuário criptografar dump de DB.

---

## §5. Backend — Storage, infra, jobs

- **`BE-INFRA-001`** · `done` · — MinIO local + interface S3-compatible.
- **`BE-INFRA-010`** · `done` · — `apps/api/app/storage/` com Protocol em `base.py` e backends `minio_backend.py`, `s3_backend.py` (cobre AWS S3, R2, B2 via factories), `azure_backend.py`, `gcs_backend.py`, `local_fs_backend.py`; switch via `STORAGE_BACKEND` env var em `app/storage/__init__.py`; testes para LocalFS + factory em `tests/test_storage_local_fs.py` e `tests/test_storage_factory.py`.
- **`BE-INFRA-020`** · `done` · — `DuckDBSession` em `apps/api/app/bio/duckdb_engine.py` (lê CSV/Parquet/GEO SOFT, attach Postgres via extension, helpers `read_csv`/`read_parquet`/`read_geo_soft`/`query`/`fetch_dicts`); singleton `get_duckdb()`; testes em `tests/test_duckdb_engine.py`.
- **`BE-INFRA-021`** · `done` · — `apps/api/app/scripts/backup_postgres.py` corre `pg_dump --format=custom --compress=9` e faz upload em `backups/postgres/` no storage backend ativo; task Celery `backup_postgres_task` + RedBeat schedule `backup-postgres-nightly` (retention 30d); CLI `metaomix-cli backup`; runbook em `docs/operations/postgres-backup.md`; testes em `tests/test_backup_postgres.py`.
- **`BE-INFRA-022`** · `done` · — Decorator `endpoint_rate_limit("5/minute")` em `apps/api/app/middleware/rate_limit.py` aplicado a `/api/v1/datasets/ingest` (POST); rejeitos contam em `metaomix_rate_limit_rejections_total{endpoint=...}`.
- **`BE-INFRA-023`** · `done` · — `ApiKeyMiddleware` em `apps/api/app/middleware/api_key.py` registrado em `main.create_app`; bypass para loopback e paths públicos; ativa quando `settings.enable_auth=True` + `settings.api_keys` (CSV); testes em `tests/test_api_key_middleware.py`.
- **`BE-INFRA-030`** · `todo` · `P2` · `M`. **Auth multi-user** com NextAuth + OAuth (GitHub, ORCID). AC: cada usuário tem seu próprio BYOK store; RLS no Postgres.
- **`BE-INFRA-031`** · `todo` · `P2` · `S`. **Health probe** sofisticado para Kubernetes. AC: `/livez`, `/readyz`, `/startupz` separados.
- **`BE-INFRA-032`** · `todo` · `P2` · `M`. **Graceful shutdown**: drain Celery, flush logs, fecha pool DB.
- **`BE-INFRA-033`** · `todo` · `P2` · `M`. **DB migrations CI**: testar `alembic upgrade head` + `alembic downgrade -1` em CI.
- **`BE-INFRA-040`** · `todo` · `P3` · `L`. **Multi-tenant** real (schemas separados por tenant). AC: cada usuário em schema isolado, mais que multi-user.
- **`BE-INFRA-041`** · `todo` · `P3` · `M`. **K8s Helm chart**. AC: `helm install metaomix` deploya stack em qualquer cluster.

---

## §6. Frontend — Componentes científicos

- **`FE-SCI-001`** · `done` · — `DatasetCard`, `ScoreBadge`, `ScoreRadial` básico, `ScoreBreakdown`, `MetadataQualityChecklist`, `ProvenanceBadge`, `NetworkStatus`, `SystemStatusBar`, `ActiveModelChip`, `ModelPicker`, `TaskProgress`, `OnboardingFlow`, `IngestionWizard`, `BYOK provider form`.

### 6.1. Visualizações faltantes (FRONTEND.md §11)

- **`FE-SCI-010`** · `done` · — `<ScoreRadial>` v2 em `apps/web/components/scientific/score-radial.tsx`; 6 sub-arcs com hover e tooltip Radix; tabela `sr-only` como fallback ARIA; respeita `prefers-reduced-motion`.
- **`FE-SCI-011`** · `done` · — `<PaperGraph>` em `apps/web/components/scientific/paper-graph.tsx`; SVG com octógono central + círculos paper (size pelo número de citações); filtros de ano e relação (generated/reused/mentions); a11y completo.
- **`FE-SCI-012`** · `done` · — `<DatasetCompareTable>` em `apps/web/components/scientific/dataset-compare-table.tsx`; até 4 colunas; sticky header; ▲▼ destaca melhor/pior em linhas numéricas; responsivo.
- **`FE-SCI-013`** · `done` · — `<OntologyChips>` em `apps/web/components/scientific/ontology-chips.tsx`; cores por ontologia (MeSH/Mondo/HPO/EFO/UMLS/DOID/UBERON/CL/OBI); links externos com `rel="noopener noreferrer"`; usado em `/dataset/[id]`.
- **`FE-SCI-014`** · `done` · — `<CitationTimeline>` em `apps/web/components/scientific/citation-timeline.tsx`; SVG nativo com cumulative line + circles por paper, hover/keyboard tooltip, `sr-only` table; respeita `motion-reduce`; story em `stories/citation-timeline.stories.tsx`; teste em `tests/citation-timeline.test.tsx`.
- **`FE-SCI-015`** · `done` · — `<VolcanoPlotEmbed>` em `apps/web/components/scientific/volcano-plot-embed.tsx`; `lazy()` import de `react-plotly.js/factory` + `plotly.js-dist-min` (não entra no bundle das outras rotas); threshold lines, top-N anotados, sr-only table; placeholders para `data-empty`/`missing-deps` graceful.
- **`FE-SCI-016`** · `done` · — `<SampleMatrix>` em `apps/web/components/scientific/sample-matrix.tsx` consome `/api/v1/datasets/{id}/sample-matrix.png` (matplotlib server-side em `routes/datasets.py`) + botão refresh + download CSV `/sample-matrix.csv`.
- **`FE-SCI-017`** · `done` · — `<ProvenanceBadge>` reescrito com Popover Radix em `apps/web/components/scientific/provenance-badge.tsx`: dl com provider/model/seed/prompt-sha/response-sha/fallback; PromptPanel com `navigator.clipboard.writeText` (copy-to-clipboard) para prompt e parameters; story em `stories/provenance-badge.stories.tsx`.

### 6.2. Refinamentos

- **`FE-SCI-020`** · `todo` · `P2` · `S`. **Skeleton consistente** em todos os componentes científicos. AC: `<DatasetCardSkeleton>` etc. para todos; sem layout shift entre loading e loaded.
- **`FE-SCI-021`** · `todo` · `P2` · `S`. **Hover preview pane** em busca. AC: 400ms hover em DatasetCard mostra summary expandido na coluna direita (já especificado em FRONTEND.md §12.2).
- **`FE-SCI-022`** · `todo` · `P2` · `M`. **Animações de score reveal**. AC: número conta de 0 ao valor final em 480ms ao primeiro mount; respeita `prefers-reduced-motion`.
- **`FE-SCI-023`** · `todo` · `P2` · `S`. **Density-aware**. AC: cada componente usa `data-density` global para ajustar padding/font-size.
- **`FE-SCI-024`** · `todo` · `P2` · `S`. **Chip cores por categoria** (oncologia, neuro, etc.). AC: token `--cat-{name}` aplicado quando categoria conhecida.
- **`FE-SCI-030`** · `todo` · `P3` · `M`. **`<DiseasePicker>`** com autocomplete UMLS-grounded. AC: type-ahead com fuzzy match em ontologias locais.

---

## §7. Frontend — Páginas e fluxos

### 7.1. Páginas existentes — completar

- **`FE-PAGE-001`** · `done` · — `/`, `/onboard`, `/search`, `/dataset/[id]`, `/settings/*`.
- **`FE-PAGE-010`** · `done` · — `apps/web/app/dataset/[id]/page.tsx` reescrito com `useQuery(['dataset',id])`; tabs Overview/Score/Samples/Papers/Similar/Export; loading skeleton, 404 EmptyState, ErrorState com retry; PaperGraph e OntologyChips integrados; busca de papers semanticamente similares via `/datasets/{id}/similar-papers`.
- **`FE-PAGE-020`** · `done` · — `apps/web/app/opportunities/page.tsx` reescrito com bento 12-col; queries reais via `GET /api/v1/datasets/opportunities`; refetch a cada 60s + botão manual; histograma SVG, lista large+underexplored, recent activity; endpoint backend em `apps/api/app/routes/datasets.py`.
- **`FE-PAGE-021`** · `done` · — `apps/web/app/collections/page.tsx` (criar/listar/deletar via `useMutation`/`useQuery`) + `apps/web/app/collections/[id]/page.tsx` (drag-drop com `@dnd-kit/sortable`, optimistic mutation `useSaveDatasetToCollection`, export JSON via `/api/v1/collections/{id}/export.json`); endpoints backend em `routes/collections.py` (`GET /{id}`, `PUT /{id}/order`, `DELETE /{id}`, `GET /{id}/export.json`).
- **`FE-PAGE-022`** · `done` · — `apps/web/app/reports/page.tsx` reescrito com `@tanstack/react-table` (`getCoreRowModel`+`getSortedRowModel`), filter por provider/model, ordenação clicável, estados loading/empty/error; backend `GET /api/v1/reports?page_size=N&dataset_id=…&provider=…` em `routes/reports.py`.
- **`FE-PAGE-023`** · `done` · — `apps/web/app/reports/[id]/page.tsx` em modo leitura: classe `reading` (serif, `var(--reading-max)`), TOC sticky com headings extraídos do markdown, botão Print (`window.print` + estilos `@media print`) e Export PDF (`apps/web/app/reports/[id]/report-pdf-download.tsx` com `@react-pdf/renderer` lazy via dynamic import).
- **`FE-PAGE-024`** · `done` · — `apps/web/app/notebooks/page.tsx` consome `GET /api/v1/notebooks` (modelo `Notebook` em `apps/api/app/models/notebook.py`, migration `d4i5j6k7l8m9`); preview da primeira cell + Download .ipynb via `/notebooks/{id}/download` (gerador parametrizado `_build_notebook` em `routes/notebooks.py`, kinds: de/qc/scrna/microbiome/generic).
- **`FE-PAGE-025`** · `done` · — `apps/web/app/search/search-view.tsx` reescrito com 10 facets (`disease`, `organism`, `data_type`, `source`, `tissue`, ranges sample/year/score/citations, `requires_raw`), todos sincronizados a URL via `nuqs`; chips ativos clicáveis para remoção; "Reset" no painel.

### 7.2. Páginas novas

- **`FE-PAGE-030`** · `todo` · `P2` · `M`. **`/sources` dashboard**. AC: tabela de fontes (GEO, SRA, …) com status, last sync, count, taxa de erro; botão "Sync now".
- **`FE-PAGE-031`** · `todo` · `P2` · `M`. **`/help` rico**. AC: seções com links, vídeo demo embedded, FAQ; pesquisável.
- **`FE-PAGE-032`** · `todo` · `P2` · `S`. **`/about`** com versão, build hash, links docs.
- **`FE-PAGE-033`** · `todo` · `P2` · `M`. **`/settings/audit`** lista de eventos.
- **`FE-PAGE-034`** · `todo` · `P2` · `M`. **`/compare`** dataset comparison page com até 4 colunas (já tem componente; falta página dedicada).
- **`FE-PAGE-040`** · `todo` · `P3` · `L`. **`/playground`** chat com dataset (RAG sobre metadados + papers).
- **`FE-PAGE-041`** · `todo` · `P3` · `M`. **`/admin`** (modo multi-user) gerenciamento de usuários.

---

## §8. Frontend — Polish, motion, a11y

### 8.1. Microinteractions (FRONTEND.md §9)

- **`FE-POLISH-010`** · `done` · — `RouteTransition` em `apps/web/components/layout/route-transition.tsx` com Framer Motion 220ms cross-fade + 6px translate; `useReducedMotion()` desativa quando o usuário tem `prefers-reduced-motion`; integrado no `AppShell`.
- **`FE-POLISH-011`** · `done` · — Reforço global em `apps/web/styles/globals.css` `@media (prefers-reduced-motion: reduce)` zera `animation-duration`/`transition-duration` em `*, *::before, *::after`; novos componentes (`provenance-badge.tsx`, `citation-timeline.tsx`, `volcano-plot-embed.tsx`, `sample-matrix.tsx`, `collections/[id]/page.tsx`) usam classes `motion-reduce:transition-none`.
- **`FE-POLISH-012`** · `done` · — `<ScrollRestoration>` em `apps/web/components/layout/scroll-restoration.tsx` (montado em `app/layout.tsx`): persiste `(pathname+search → scrollY)` em `sessionStorage`, restaura via `requestAnimationFrame` x2 no próximo render do mesmo key.
- **`FE-POLISH-013`** · `done` · — `useSaveDatasetToCollection` em `apps/web/lib/queries.ts` faz `onMutate` insertion otimística no cache `["collection", id]` com placeholder `{title: "Saving…"}`; `onError` reverte para o snapshot anterior; `onSettled` invalida.

### 8.2. Acessibilidade WCAG 2.2 AA

- **`FE-A11Y-020`** · `done` · — Storybook 8 + axe-core: `apps/web/.storybook/main.ts` (`@storybook/addon-a11y` + Next.js framework), `preview.ts` configura regras axe; `test-runner.ts` chama `axe-playwright.checkA11y` em cada story; job `storybook-a11y` em `.github/workflows/ci.yml` executa via `@storybook/test-runner`.
- **`FE-A11Y-021`** · `done` · — Job `lighthouse-a11y` em `.github/workflows/ci.yml`: `pnpm build` + `pnpm start`, roda `lighthouse` em `/`, `/search`, `/opportunities`, `/collections`, `/reports`, parseia JSON, falha o build se `accessibility < 95` em qualquer rota.
- **`FE-A11Y-022`** · `todo` · `P2` · `S`. **Skip-to-main link**. AC: primeiro foco visível pula para `<main>`.
- **`FE-A11Y-023`** · `todo` · `P2` · `M`. **Heading hierarchy** validada. AC: 1 `h1` por página; `h2`/`h3` em ordem.
- **`FE-A11Y-024`** · `todo` · `P2` · `M`. **Screen reader testado** com NVDA/VoiceOver/Orca. AC: passa em fluxo "ingest dataset → ver score → gerar report".

### 8.3. Performance

- **`FE-PERF-030`** · `todo` · `P2` · `M`. **Performance budget** em CI. AC: Lighthouse perf ≥ 95; bundle < 130 KB gz; falha build se exceder.
- **`FE-PERF-031`** · `todo` · `P3` · `M`. **Web Vitals → Prometheus** local. AC: `web-vitals` package envia para `/api/v1/metrics/vitals`; painel Grafana.
- **`FE-PERF-032`** · `todo` · `P3` · `S`. **Plotly/Cytoscape lazy** confirmar via bundle analyzer. AC: rotas que não usam não carregam o bundle.

---

## §9. Pipelines bioinformáticos

- **`BIO-PIPE-010`** · `done` · — `pipelines/snakemake/rnaseq/Snakefile` (FastQC → fastp → STAR + Salmon → DESeq2 → MultiQC → upload MinIO); envs Conda em `envs/{qc,trim,align,quant,deseq2}.yaml`; script DESeq2 em `scripts/run_deseq2.py` (pydeseq2); `config.yaml` declara samples/genome/contrast/MinIO endpoint.
- **`BIO-PIPE-011`** · `done` · — `pipelines/snakemake/scrna/Snakefile` baixa PBMC 3k do 10x → `scripts/run_scanpy.py` (QC, normalize, PCA, neighbors, leiden, UMAP, rank_genes_groups); env `envs/scanpy.yaml` (scanpy 1.10 + leidenalg).
- **`BIO-PIPE-012`** · `done` · — `pipelines/snakemake/microbiome/Snakefile` (DADA2 wrapper → diversity); `scripts/diversity.py` calcula Shannon/Chao1/observed_otus + Bray-Curtis com scikit-bio; envs `envs/{dada2,diversity}.yaml`.
- **`BIO-PIPE-020`** · `todo` · `P2` · `M`. **Notebook generator** parametrizado via `nbformat`. AC: `POST /api/v1/datasets/{id}/notebooks/generate?type=de` cria `.ipynb` no MinIO; render preview.
- **`BIO-PIPE-021`** · `todo` · `P2` · `M`. **`pydeseq2`** integrado (DE em Python sem R).
- **`BIO-PIPE-022`** · `todo` · `P2` · `M`. **`gseapy`** enrichment endpoint.
- **`BIO-PIPE-023`** · `todo` · `P2` · `M`. **`decoupler-py`** TF/pathway activity.
- **`BIO-PIPE-030`** · `todo` · `P3` · `L`. **HPC / SLURM profile** Snakemake.
- **`BIO-PIPE-031`** · `todo` · `P3` · `M`. **Apptainer/Singularity** containers.
- **`BIO-PIPE-032`** · `todo` · `P3` · `XL`. **Workflow GUI** (drag-drop steps).

---

## §10. Qualidade — testes & CI

- **`QA-001`** · `done` · — Tests scoring engine, normalize, crypto, health.
- **`QA-010`** · `done` · — Cobertura backend 80.04% (133 testes passando) com `pytest --cov=app --cov-fail-under=80`; `fail_under = 80` adicionado em `pyproject.toml [tool.coverage.report]`; novos testes em `tests/test_difficulty.py`, `test_circuit_breaker.py`, `test_ground_truth.py`, `test_calibrate_weights.py`, `test_zenodo_client.py`, `test_europepmc_client.py`, `test_sra_client.py`, `test_pubmed_fallback.py`, `test_master_password.py`, `test_master_key_extra.py`, `test_storage_local_fs.py`, `test_storage_factory.py`, `test_geo_client.py`, `test_icite_client.py`, `test_normalize_extra.py`, `test_scoring_service.py`, `test_settings_store.py`, `test_settings_repository.py`, `test_settings_service.py`, `test_rate_limit.py`, `test_routes_basic.py`, `test_observability_metrics.py`, `test_errors.py`.
- **`QA-020`** · `done` · — `apps/web/vitest.config.ts` adicionou `coverage: { provider: 'v8', thresholds: { lines: 60, statements: 60, functions: 60, branches: 50 } }`; tests novos em `tests/utils.test.ts`, `tests/score-radial.test.tsx`, `tests/citation-timeline.test.tsx`, `tests/ontology-chips.test.tsx`; comando `pnpm --filter @metaomix/web test:coverage`.
- **`QA-021`** · `done` · — Playwright E2E em `apps/web/tests/e2e/`: 00-onboarding, 01-ingest (POST `/api/v1/datasets/ingest`), 02-search (URL state), 03-dataset-detail, 04-byok (lista providers + master-password + audit). Config em `playwright.config.ts` já existia.
- **`QA-022`** · `done` · — Storybook 8 em `apps/web/.storybook/{main.ts,preview.ts,test-runner.ts}`; stories iniciais em `apps/web/stories/{score-radial,citation-timeline,ontology-chips,provenance-badge}.stories.tsx`; scripts `storybook`/`storybook:build`/`storybook:axe` em `apps/web/package.json`.
- **`QA-023`** · `done` · — Visual regression em `apps/web/tests/e2e/05-visual.spec.ts`: 6 rotas (`/`, `/opportunities`, `/search`, `/collections`, `/reports`, `/notebooks`), `toMatchSnapshot` com `maxDiffPixelRatio: 0.02`; baseline regenerável via `--update-snapshots`.
- **`QA-030`** · `done` · — `apps/api/tests/test_scoring_properties.py` com `hypothesis` (max_examples=120 para o teste principal, 30-50 para outras propriedades): invariantes `0 ≤ final_score ≤ 100`, monotonicidade do metadata score, normalização de pesos.
- **`QA-031`** · `todo` · `P2` · `M`. **`testcontainers` Postgres real** em CI. AC: usa pgvector real, não SQLite mock.
- **`QA-032`** · `todo` · `P2` · `M`. **Locust load test**. AC: 100 req/s sustentado por 5min sem degradação.
- **`QA-033`** · `todo` · `P2` · `M`. **Mutation testing** (mutmut) em scoring/. AC: ≥ 70% mutation kill.
- **`QA-034`** · `todo` · `P2` · `M`. **Contract tests** para BYOK providers. AC: cada provider tem teste de contrato com mock httpx.
- **`QA-040`** · `todo` · `P3` · `M`. **Fuzzing** dos parsers (XML PubMed, GEO SOFT). AC: hypothesis-based fuzz não crasha.

---

## §11. Observabilidade & ops

- **`OPS-001`** · `done` · — `docker-compose.observability.yml` template com Grafana stack.
- **`OPS-010`** · `done` · — `app/observability/tracing.py` instrumenta FastAPI + SQLAlchemy + httpx + Redis com OTLP/HTTP exporter; defaults agora têm `enable_telemetry=True` + `otel_exporter_otlp_endpoint='http://otel-collector:4318/v1/traces'` (`app/config.py`); collector definido em `docker-compose.observability.yml` + config `infra/observability/otel-collector.yml`.
- **`OPS-011`** · `done` · — Três dashboards JSON provisionados em `infra/observability/dashboards/{api-health,ingestion-stats,ai-providers}.json`; `grafana-dashboards.yml` provisioner aponta para `/var/lib/grafana/dashboards`.
- **`OPS-012`** · `done` · — Loki em `infra/observability/loki/config.yml` (TSDB v13, retenção 168h) + Promtail em `infra/observability/promtail/config.yml` (docker SD + JSON pipeline extrai `level`/`event`/`request_id`); compose já expõe Loki em `:3100` e o ajuste de paths foi feito no override de observability.
- **`OPS-020`** · `todo` · `P2` · `M`. **Sentry / GlitchTip** BYOK. AC: ativa via `Settings → Privacy`; errors aparecem em DSN do user.
- **`OPS-021`** · `todo` · `P2` · `S`. **Healthcheck Beat** real (não disable).
- **`OPS-022`** · `todo` · `P2` · `M`. **Alertas** (Prometheus Alertmanager). AC: regra "API 5xx rate > 5%" dispara webhook.
- **`OPS-023`** · `todo` · `P2` · `S`. **Métricas custom** scoring (P50, P95 latência por componente).
- **`OPS-030`** · `todo` · `P3` · `M`. **Distributed tracing** completo (header propagation entre services).
- **`OPS-031`** · `todo` · `P3` · `M`. **Profiling contínuo** (py-spy / pyroscope local).

---

## §12. Distribuição & lançamento

- **`DIST-001`** · `done` · — Docker Compose canonical + overrides.
- **`DIST-010`** · `done` · — `.github/workflows/release.yml` job `build-and-sign` usa `docker/setup-qemu-action` + `docker/build-push-action` com `platforms: linux/amd64,linux/arm64` para api e web; manifest list publicada em `ghcr.io/metaomix/{api,web}`.
- **`DIST-011`** · `done` · — Mesmo job adiciona `anchore/sbom-action` (SPDX-JSON) para api e web, instala `cosign` e roda `cosign sign` + `cosign attest --type spdxjson` em cada imagem; SBOMs anexados ao release via `softprops/action-gh-release`.
- **`DIST-012`** · `done` · — `release-please` configurado em `.release-please-config.json` + `.release-please-manifest.json`; job `release-please` em `.github/workflows/release.yml` abre PRs versionadas seguindo conventional commits e dispara o build/sign quando merged.
- **`DIST-020`** · `todo` · `P2` · `XL`. **Tauri desktop bundle** v0.5. AC: `.deb`/`.AppImage`/`.dmg`/`.msi` que embute Postgres + Python sidecar; usuário não-técnico instala num clique.
- **`DIST-021`** · `todo` · `P2` · `M`. **CLI standalone** via `uv tool install metaomix-cli`. AC: `metaomix-cli serve` sobe stack local sem Docker.
- **`DIST-022`** · `todo` · `P2` · `M`. **Helm chart** publicado em `charts/metaomix`.
- **`DIST-023`** · `todo` · `P2` · `S`. **GitHub Container Registry** auto-pulls.
- **`DIST-030`** · `todo` · `P3` · `L`. **Tauri Mobile** (futuro distante).
- **`DIST-031`** · `todo` · `P3` · `M`. **Homebrew formula**.
- **`DIST-032`** · `todo` · `P3` · `M`. **AUR package** (Arch).

---

## §13. Documentação & comunidade

- **`DOC-001`** · `done` · — README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, GOVERNANCE, MAINTAINERS, CHANGELOG, metaomix-project.md, STACK.md, FRONTEND.md.
- **`DOC-010`** · `done` · — Site Docusaurus em `apps/docs/` (`docusaurus.config.ts`, `sidebars.ts`, 8 páginas em `docs/` cobrindo getting-started/architecture/scoring/ingestion/byok/operations/api/contributing); workflow `.github/workflows/docs.yml` faz build + deploy em GitHub Pages.
- **`DOC-011`** · `todo` · `P2` · `M` · — Recategorizado de P1 para P2 conforme `BACKLOG.md §22.8` e `docs/adr/0004-doc-011-recategorization.md`. Infra completa permanece: script + storyboard + recording command em `docs/marketing/demo-video-script.md`; placeholder `<!-- VIDEO_URL -->` em `README.md`. Delta humano (gravação + upload + substituição do placeholder) re-priorizado para janela v0.3. [Sessão 4 / Onda H]
- **`DOC-020`** · `todo` · `P2` · `S`. **ADR template** em `docs/adr/0000-template.md`. AC: 5 ADRs já escritos para decisões grandes (BYOK, Ollama default, scoring v1, …).
- **`DOC-021`** · `todo` · `P2` · `S`. **API reference** auto-gerada (Sphinx-autoapi).
- **`DOC-022`** · `todo` · `P2` · `M`. **Tutorial** end-to-end "ingest → score → report". AC: 10-passo guiado com screenshots.
- **`DOC-023`** · `todo` · `P2` · `S`. **Contributing guide** com fluxo PR.
- **`DOC-024`** · `todo` · `P2` · `M`. **Glossary biomédico** (`docs/glossary.md`).
- **`DOC-030`** · `todo` · `P3` · `M`. **Discord server** + bot All Contributors.
- **`DOC-031`** · `todo` · `P3` · `S`. **Newsletter** "Underexplored Datasets of the Week" via Substack.
- **`DOC-032`** · `todo` · `P3` · `M`. **Demo URL pública** com dados de exemplo.
- **`DOC-033`** · `todo` · `P3` · `L`. **Parcerias institucionais** (ELIXIR, EBI, NIH ODSS).

---

## §14. Ciência — validação do método

- **`SCI-001`** · `done` · — `data/ground_truth.csv` com 51 datasets reais (GEO/SRA/Zenodo) rotulados via heurística objetiva documentada e marcados `# PROVISIONAL` no header; infra de IRR via Cohen's kappa em `apps/api/app/scripts/ground_truth.py`; ADR completo em `docs/adr/0001-scoring-weights-v1.md` com plano de substituição por rotulagem humana antes de v1.0; testes em `tests/test_ground_truth.py`.
- **`SCI-002`** · `superseded by BE-SCORE-010` · — `BE-SCORE-010` já minimiza MSE contra ground truth (Pearson r=0.92, Spearman r=0.90, ADR-0001). Delta opcional para 2ª iteração entregue como `apps/api/app/scripts/calibrate_weights_bayesian.py` (scikit-optimize `gp_minimize` over 5-D simplex), ativável quando rotulagem humana real substituir o ground-truth provisional antes de v1.0.
- **`SCI-010`** · `todo` · `P2` · `XL`. **Paper de método** (target: Bioinformatics Applications Note ou bioRxiv). AC: manuscript em `docs/paper/` com método, validação, comparação com baselines.
- **`SCI-011`** · `todo` · `P2` · `XL`. **Estudos de caso** (3 pesquisadores reais usam por 1 mês). AC: relatório com feedback estruturado.
- **`SCI-020`** · `todo` · `P3` · `XL`. **Comparação contra GREIN, OmicsDI**. AC: análise quantitativa de overlap, diferenças, vantagens.
- **`SCI-021`** · `todo` · `P3` · `XL`. **Hackathon/workshop** ELIXIR ou similar.

---

## §15. Extensões pós-MVP — não começar antes de v1.0

> Conforme `metaomix-project.md` §23, **estas extensões são tentação**. Não construir até o core estar validado (P0 + P1 fechados, `SCI-001/002` concluídos, 50+ usuários ativos).

- **`EXT-010`** · `todo` · `P3` · `XL`. **Open Biomarker Hunter** (§23.1).
- **`EXT-020`** · `todo` · `P3` · `XL`. **Microbiome Opportunity Map** (§23.2).
- **`EXT-030`** · `todo` · `P3` · `XL`. **Single-cell Atlas Radar** (§23.3).
- **`EXT-040`** · `todo` · `P3` · `XL`. **Grant Idea Generator** (§23.4).
- **`EXT-050`** · `todo` · `P3` · `XL`. **Reproducibility Checker** (§23.5).

---

## §16. Roadmap de execução — próximas 8 sessões

> Caminho mínimo para "usável por pesquisadores externos com integridade científica".

### sessão 1–2 — Tier 2 ingestion + scoring v1.1

- `BE-INGEST-010` SRA · `BE-INGEST-011` Zenodo · `BE-INGEST-012` Europe PMC
- `BE-AI-010` paper embeddings
- `BE-SCORE-011` Reanalysis Difficulty
- `FE-PAGE-010` /dataset/[id] real

### sessão 3–4 — Visualizações canônicas + BYOK completo

- `FE-SCI-010` ScoreRadial v2
- `FE-SCI-011` PaperGraph
- `FE-SCI-012` CompareTable
- `FE-SCI-013` OntologyChips
- `BE-AI-021..025` Mistral, Gemini, Bedrock, Azure, Cohere

### sessão 5–6 — Polish UI + a11y + tests

- `FE-PAGE-020..024` opportunities, collections, reports, report/[id], notebooks
- `FE-POLISH-010..013` motion + UX
- `FE-A11Y-020/021` axe + Lighthouse CI
- `QA-010` cobertura backend 80%

### sessão 7 — Pipelines + ground truth

- `BIO-PIPE-010` RNA-seq pipeline
- `BIO-PIPE-020` Notebook generator
- `SCI-001` Ground-truth dataset (start)

### sessão 8 — Lançamento alfa público

- `DIST-010..012` multi-arch + SBOM + release notes
- `DOC-010..011` site + vídeo demo
- `QA-021` Playwright E2E suite
- `OPS-010..012` OpenTelemetry + Grafana dashboards

**Saída do roadmap:** v0.2.0-alpha pronta para 10 testers reais, com metodologia de validação sendo coletada paralelo.

---

## §19. Frontend rebuild — Sessão 3 (2026-05-02)

> Sessão dedicada exclusivamente ao frontend. 19 IDs novos `FE-*` criados e fechados em uma única sessão. Todas as 22 rotas em produção respondem HTTP 200. Build limpo (`docker compose build web`), containers healthy. Detalhamento item-a-item abaixo.

### 19.1. Foundation (Onda 0)

- **`FE-FOUND-010`** · `done` · — Design tokens v3 reescritos em `apps/web/styles/tokens.css`: 4 score bands (`--score-low/mid/high/exceptional`), paleta categorias biomédicas (`--cat-{oncology,neuro,cardio,immune,metabolic,infectious,rare,development,aging,other}`), paleta ontologias (`--ont-{mesh,mondo,hpo,efo,umls,doid,uberon,cl,obi}`), 4-track motion (`--motion-{instant,fast,base,slow,deliberate}` + 4 easings), density-aware vars (`--density-{row-h,button-h,input-h,cell-py,cell-px,card-p}`) com `[data-density="compact"]` override, theme dark/light com paridade, 2-layer shadows. Tipografia: Inter Variable (UI) + Source Serif 4 Variable (report mode `.reading`) + JetBrains Mono Variable (mono/accession), `font-feature-settings: "cv11" "ss01" "ss03"`, escala modular 1.125. `globals.css` ganhou utilities `.overline`, `.num`, `.accession`, `.card-shell`, `.hairline`.
- **`FE-FOUND-011`** · `done` · — `AppShell` reescrito em `apps/web/components/layout/app-shell.tsx`: skip-to-main link a11y + `MasterPasswordGate` + `GlobalProgressBar` + `Sidebar` + `TopBar` + `RouteTransition` + `<main id="main-content">` com `max-w-[var(--content-max)]`. Layout flex min-w-0 evita overflow horizontal de tabelas densas.
- **`FE-FOUND-012`** · `done` · — `Sidebar` reescrita em `apps/web/components/layout/sidebar.tsx`: 4 grupos (Discover, Dataset Workspace, Analysis, Operations) + Settings + footer `Index` (datasets/scored/embedded counts via `useDatasetStats`). Collapsible 248px↔56px persistido em `localStorage["metaomix.sidebar.collapsed"]`. Active state com left-bar accent (4px wide rounded-full). Hover reveals shortcut Kbd. `aria-current="page"` correto.
- **`FE-FOUND-013`** · `done` · — `TopBar` reescrita em `apps/web/components/layout/topbar.tsx`: breadcrumb dinâmico auto-extraído de pathname com `SEGMENT_LABELS` map + `NON_LINKABLE_PARENTS = {dataset, notebook, report}` (não cria link inválido para rotas dynamic-only); ⌘K command-palette trigger; `SystemStatusDot` semáforo (verde/amber/red) com pulse-ping derivado de `useSystemStatus({refetchInterval: 8000})`; `DensityToggle`; `ThemeToggle` (Light→Dark→System cycle); botão `KeyboardShortcuts` (`?` aciona modal listando 14 atalhos).
- **`FE-FOUND-014`** · `done` · — `CommandPalette` reescrito em padrão Raycast/Linear em `apps/web/components/command/{command,command-palette-provider}.tsx`: anchored-top (`top-[15%]`), 640px max, overlay `bg-black/60 backdrop-blur-[6px]`, animação `slide-in-from-top-2 + zoom-in-[0.97]`, header com `<DialogTitle sr-only>` + `<DialogDescription sr-only>` (a11y), input h-14 com `Kbd "esc"` à direita, items h-9 com selected accent-bar vertical à esquerda + ícone vira accent + shortcut fade-in, group headings overline, footer hint bar (↑↓ navigate · ↵ select · esc close · contagem de resultados). Fuzzy search dinâmico em `/search` (debounced ≥2 chars), 16 navigate entries, 5 actions (Ingest GEO/SRA/Compare/Toggle theme/Settings). Atalhos globais: ⌘K, ⌘,, 1, o, b, r, n.
- **`FE-FOUND-015`** · `done` · — `GlobalProgressBar` em `apps/web/components/layout/global-progress-bar.tsx`: barra Linear-style ligada a `useIsFetching` + `useIsMutating` + route-key change (proxy de Next.js navigation), animação CSS keyframes `metaomix-progress` 1.4s, `motion-reduce:transition-none`. Wrapped em `<Suspense>` (usa `useSearchParams`).
- **`FE-FOUND-016`** · `done` · — Hooks novos em `apps/web/lib/queries.ts`: `useOpportunities`, `useDataset`, `useSimilarPapers`, `useExplainDataset`, `useCompareDatasets`, `useCollections`, `useCollection`, `useReports`, `useReport`, `useGenerateReport`, `useNotebooks`, `useGenerateNotebook`, `useAuditLog`, `useAssignmentsMutation`, `useExportConfig`, `useImportConfig`, `useCollectionMutations`, `useEmbedAll`/`useEmbedPapersAll`/`useScoreAll`. Todos com staleTime calibrado por domínio (lookups 5min, datasets 60s, audit 15s, opportunities 60s).

### 19.2. Discover (Onda 1)

- **`FE-DISCOVER-010`** · `done` · — `apps/web/app/page.tsx` reescrito do zero: hero com sub-copy + ⌘K trigger inline, 4 KPIs (Datasets/Sources/Median score/Embedded) com sparkline 30d, recent activity timeline (5 itens), top 4 opportunities, score histogram clicável (filtra `/search?min_score=&max_score=`), collections sidebar, "Continue where you left off" via `localStorage["metaomix.recentDatasets"]`.
- **`FE-DISCOVER-011`** · `done` · — `apps/web/app/sources/page.tsx` (NEW): tabela 10 fontes (GEO/PubMed/iCite/SRA/Zenodo/EuropePMC/ENA/ExpressionAtlas/OpenTargets/HCA) com tier badge T1/T2/T3, `StatusDot` semáforo, contagem de records via `useDatasetStats.by_source`, sparkline 14d, sync inline (term + max + button) que dispara `POST /datasets/ingest`, deeplinks docs (GitHub.md anchor) + upstream (rel=noopener noreferrer).
- **`FE-DISCOVER-012`** · `done` · — `apps/web/app/opportunities/page.tsx` reescrito com bento 12-col: header com link "Methodology" → GitHub `docs/scoring.md`, refresh-now button + auto-refresh 60s, 5 blocos (Top this week 7-col, Score distribution 5-col, Rising areas 6-col com mini-bars, Large & underexplored 6-col, Recent activity 12-col footer). `DistributionPanel` com 10 bins clicáveis tonalizados por score band (low/mid/high/exceptional).

### 19.3. Dataset Workspace (Onda 2)

- **`FE-WORKSPACE-010`** · `done` · — `apps/web/app/dataset/[id]/page.tsx` reescrito completo: header denso (accession `code`+badges), 9 tabs (Overview/Score/Samples/Papers/Similar/Reports/Notebooks/Provenance/Raw), score sidebar sticky com `<ScoreRadial>`+`<ScoreBreakdown>`+`<MetadataQualityChecklist>` (10 fields), ações `Save to collection` (popover otimístico via `useSaveDatasetToCollection`), `Generate report` (`useGenerateReport`), `Generate notebook` (popover com 5 kinds: de/qc/scrna/microbiome/generic), `Recompute score`, `Add to compare`, `View on {source}` (external link). `<SampleMatrix>` integrado em Samples tab. `<PaperGraph>` + `<CitationTimeline>` em Papers. `<ExplainSection>` em Overview com `<ProvenanceBadge>`. `<JsonViewer>` em Raw tab. Provenance tab com timeline de eventos LLM/embedding. Tracking via `localStorage["metaomix.recentDatasets"]`.
- **`FE-WORKSPACE-011`** · `done` · — `apps/web/app/compare/page.tsx` (NEW): slots 2–10 datasets searchable via combobox (cada slot busca via `/search` debounced ≥2 chars), tabela densa sectionada (Identity/Opportunity/Score components/Volume), sticky header + sticky primeira coluna, ▲▼ best/worst highlight em linhas numéricas (`bg-green-500/10 font-semibold`), `Suspense` wrapper em volta de `useQueryState` para evitar prerender bail.

### 19.4. Analysis (Onda 3)

- **`FE-ANALYSIS-010`** · `done` · — `apps/web/app/notebook/[id]/page.tsx` (NEW): viewer real `.ipynb` que faz fetch do download endpoint, parseia JSON nbformat e renderiza `markdown` cells via `<MarkdownContent>`, `code` cells em `<pre>` mono com syntax-highlight, outputs (text/png/html) via `<OutputRenderer>` (image PNG base64 inline, HTML via `dangerouslySetInnerHTML`, text/plain pre). Header com kind badge, cell count, dataset link, Download .ipynb.
- **`FE-ANALYSIS-011`** · `done` · — `apps/web/app/pipelines/page.tsx` (NEW) com 3 cards (Bulk RNA-seq / scRNA scanpy / Microbiome diversity) com inputs/outputs/runtime/tools. `apps/web/app/pipelines/[kind]/page.tsx` (NEW) com `SPECS` dict por kind: rules numeradas (DAG textual), run command bash, sample config.yaml monoespaçado, link source GitHub.

### 19.5. Operations (Onda 4)

- **`FE-OPS-010`** · `done` · — `apps/web/app/operations/page.tsx` (NEW): overview dashboard com 5 service cards (API/Database/Redis/MinIO/Ollama) via `useSystemStatus({refetchInterval: 5000})`, `StatusDot` por service, latency display, KPIs índice (datasets/scored/embedded/sources active), tabela de modelos Ollama instalados.
- **`FE-OPS-011`** · `done` · — `apps/web/app/operations/ingestion/page.tsx` (NEW): formulário trigger (source select, term input, max input, sync button) que dispara `POST /datasets/ingest`, `<TaskProgress>` live ligado ao task_id retornado, per-source state table com status. URL state via `nuqs` (Suspense wrapper).
- **`FE-OPS-012`** · `done` · — `apps/web/app/operations/ai/page.tsx` (NEW): tabela 11 BYOK providers (anthropic/openai/groq/mistral/gemini/bedrock/azure/cohere/openai_compatible/ncbi + locais), domain monoespaçado, `StatusDot` (configured/local/inactive), supported tasks badges, link Docs. Active assignments grid abaixo.
- **`FE-OPS-013`** · `done` · — `apps/web/app/operations/audit/page.tsx` (NEW): audit log filtrável via `useAuditLog`, presets (All/Secrets/Ingestion/AI) + custom prefix input, tabela densa (timestamp/event/target/status/message), CSV export inline (gera blob client-side).
- **`FE-OPS-014`** · `done` · — `apps/web/app/operations/jobs/page.tsx` (NEW): RedBeat schedule (3 entries: refresh-stale-datasets-nightly / backup-postgres-nightly / rescore-all-weekly) + 6 queues (ingestion/ai-cpu/ai-gpu/ai-cloud/reports/maintenance) + Flower deeplink (`http://localhost:5556`).

### 19.6. Settings (Onda 5)

- **`FE-SETTINGS-010`** · `done` · — `apps/web/app/settings/{layout,page}.tsx` reestruturado: nav esquerda 8 entries (Overview/AI providers/Models/Security/Storage/Preferences/Import-Export/About) com ícones, hub central com 7 cards + status counters (provider configurados, secrets count). Removido `/settings/general` e `/settings/privacy` (deprecated → `/settings/preferences` e `/settings/security`).
- **`FE-SETTINGS-011`** · `done` · — `apps/web/app/settings/security/page.tsx` (NEW): consume `GET /settings/master-password`, mostra State/Configured/OS keychain/Source/Secrets count, deeplink para `/operations/audit`, disclosure policy 90d com email PGP.
- **`FE-SETTINGS-012`** · `done` · — `apps/web/app/settings/preferences/page.tsx` (NEW): SegmentedControl para Theme (Light/System/Dark via `next-themes`), Density (Comfortable/Compact via `useDensity`), Motion (auto/always reduced via `localStorage["metaomix.reducedMotion"]` + `data-motion`), Locale (en-US/pt-BR via `data-lang`).
- **`FE-SETTINGS-013`** · `done` · — `apps/web/app/settings/import-export/page.tsx` (NEW): consome `useExportConfig` (download JSON snapshot sem secrets) + `useImportConfig` (file input → `POST /settings/import` cria `UserSecret` placeholders inativos), feedback `imported {N} placeholders` + deeplink para `/settings/providers`.

### 19.7. Componentes novos (Onda 0–7)

- **`FE-CMP-010`** · `done` · — `<Sparkline>` em `apps/web/components/scientific/sparkline.tsx`: SVG nativo 64×18, props `values`/`width`/`height`/`stroke`/`baseline`, inherits `currentColor`, sr-only fallback para empty.
- **`FE-CMP-011`** · `done` · — `<KpiCard>` em `apps/web/components/scientific/kpi-card.tsx`: 4 variants (count/percentage/latency/currency-equivalent), Sparkline 30d à direita, `<DeltaPill>` com ↑↓→ ícones e cor por sinal, `loading` skeleton, `href` opcional torna em `<a>`.
- **`FE-CMP-012`** · `done` · — `<StatusDot>` em `apps/web/components/scientific/status-dot.tsx`: 4 tones (ok/warn/error/off) com pulse-ping opcional, `aria-label` automático.
- **`FE-CMP-013`** · `done` · — `<JsonViewer>` em `apps/web/components/scientific/json-viewer.tsx`: collapsible recursivo com search filter, copy raw button, syntax color (string=green / number=amber / bool=accent / null=tertiary), max-h 480 scroll.
- **`FE-CMP-014`** · `done` · — `<MarkdownContent>` em `apps/web/components/scientific/markdown-content.tsx`: react-markdown + remark-gfm + remark-math + rehype-highlight + rehype-katex, variants `ui`/`reading`, code component que diferencia inline (background subtle) vs block (border + bg-subtle + mono), links externos com `noopener noreferrer`, blockquote com border-left accent.
- **`FE-CMP-015`** · `done` · — `<DensityToggle>` em `apps/web/components/layout/density-toggle.tsx`: Maximize/Minimize icon cycle, persiste via `useDensity` hook (já existia).
- **`FE-CMP-016`** · `done` · — `<EmptyState>` revisado: icon em círculo bg-subtle, copy hierarchy `font-semibold` + body `text-secondary`.
- **`FE-CMP-017`** · `done` · — `<ProviderChip>` parametrizado: aceita `provider`/`model` props (antes era hardcoded "Ollama qwen2.5:7b").
- **`FE-CMP-018`** · `done` · — Comando palette `CommandItem` ganhou estrutura "row Raycast" em `apps/web/components/command/command.tsx`: h-9 base, group hover/select com bg-accent-soft, left-bar accent (`before:` pseudo), ícone vira accent quando selected, `<CommandShortcut>` com fade-in opacity 0→100. `Kbd` refinado (h 18px, border subtle, bg default, text-secondary, tabular-nums).

---

## §20. Gaps detectados na auditoria de fechamento da Sessão 3

> Itens novos identificados durante o build/teste do frontend rebuild que ficaram para próxima sessão. Numerados a partir de `FE-GAP-010` para evitar colisão com IDs existentes.

### 20.1. Foundation — dívida técnica

- **`FE-GAP-010`** · `done` · — Codegen `openapi-typescript` em `apps/web/scripts/codegen-api.mjs` (live `$API_URL/openapi.json` com fallback `.session-notes/openapi-snapshot.json`); script `codegen:check` + job CI `codegen-check` (`.github/workflows/ci.yml`); hook lefthook `openapi-codegen` regenera em alterações de `apps/api/app/{routes,schemas}/`. Tipos gerados em `apps/web/lib/api-types.generated.ts` (3747 linhas). [Sessão 4 / Onda A]
- **`FE-GAP-011`** · `done` · — Primitivas `<Button>`, `<Input>`, `<Select>`, `<Tabs>` agora consomem `var(--density-button-h)` / `var(--density-button-h-sm)` / `var(--density-input-h)` / `var(--density-input-px)`. AC `grep -r "h-\[var(--density" apps/web/components/ui/` retorna 6 matches. [Sessão 4 / Onda A]
- **`FE-GAP-012`** · `done` · — `apps/web/components/ui/drawer.tsx` (Radix Dialog em side variant left/right/top/bottom, `cva` + `prefers-reduced-motion`); story `stories/drawer.stories.tsx` com 4 lados; teste `tests/drawer.test.tsx` (3 testes). [Sessão 4 / Onda A]
- **`FE-GAP-013`** · `done` · — `apps/web/components/ui/hover-card.tsx` (Radix HoverCard portalized, motion-reduce safe); story `stories/hover-card.stories.tsx` com DatasetPreview; teste `tests/hover-card.test.tsx`. [Sessão 4 / Onda A]
- **`FE-GAP-014`** · `done` · — `apps/web/components/ui/context-menu.tsx` (Radix ContextMenu completo: Item, CheckboxItem, RadioItem, SubTrigger, SubContent, Label, Separator, Shortcut). Wired em `apps/web/app/search/search-view.tsx` `<DatasetRow>` com 4 ações reais (Save / Compare / Generate report / Copy accession via `navigator.clipboard`). Story + teste. [Sessão 4 / Onda A]
- **`FE-GAP-015`** · `done` · — `apps/web/components/ui/range-slider.tsx` (Radix Slider dual-handle, tipo `[number, number]` estrito, `formatValue`, `aria-label` por thumb, `prefers-reduced-motion` herdado). Wired em `apps/web/app/search/search-view.tsx` para sample/year/score/citations (substitui 8 inputs por 4 sliders); story com 3 estados; teste com 4 cenários. [Sessão 4 / Onda A]
- **`FE-GAP-016`** · `done` · — `apps/web/components/ui/multi-select.tsx` (cmdk + Radix Popover; chips + typeahead + clear all + count + remove individual). Wired em `apps/web/app/search/search-view.tsx` para 5 facets (diseases/organisms/dataTypes/sources/tissues) substituindo Checkbox lists; preserva valores selecionados quando facet response não os retorna. Story 3 estados; teste 5 cenários. [Sessão 4 / Onda A]
- **`FE-GAP-017`** · `done` · — `apps/web/components/ui/searchable-combobox.tsx` (cmdk + Radix Popover, single-value, group support, `filterClient` toggle para modo server-driven). Wired em `apps/web/app/compare/page.tsx` `SlotPicker` (modo server-driven com `onSearchChange`). Será reutilizado pelo BYOK domain switcher (FE-GAP-060). Story 2 estados; teste 5 cenários. [Sessão 4 / Onda A]

### 20.2. Discover — refinamento

- **`FE-GAP-020`** · `done` · — Hover preview pane (3ª coluna 360px sticky) em `apps/web/app/search/search-view.tsx#HoverPreviewPane`; 400ms hover-in / 200ms hover-out via timers; integra-se ao j/k highlight. [Sessão 4 / Onda B]
- **`FE-GAP-021`** · `done` · — Grid/Table toggle em `apps/web/app/search/search-view.tsx#ViewToggle`; persistido em `localStorage["metaomix.search.view"]`; tecla `g` alterna; `<DatasetTable>` denso TanStack-Virtual-ready. [Sessão 4 / Onda B]
- **`FE-GAP-022`** · `done` · — j/k navigation em `SearchResults`; j incrementa, k decrementa, Enter abre `/dataset/[id]`, Esc deseleciona; suprime quando o foco está em input/textarea/contenteditable. [Sessão 4 / Onda B]
- **`FE-GAP-023`** · `done` · — `useInfiniteQuery` em `apps/web/app/search/search-view.tsx`; sentinel `IntersectionObserver` com `rootMargin: 200px` dispara `fetchNextPage`; `getNextPageParam` baseado em `meta.page < meta.total_pages`. [Sessão 4 / Onda B]
- **`FE-GAP-024`** · `done` · — Endpoint `/sources/status` em `apps/api/app/routes/sources.py` agregando 3 fontes (`datasets` count + `audit_logs.event LIKE 'ingestion.%'` 24h + `breaker_registry.snapshot()`); ADR-0003 em `docs/adr/0003-sources-status-endpoint.md`; hook `useSourcesStatus` em `lib/queries.ts`; `/sources/page.tsx` consome live status (substitui inferência de `by_source`). [Sessão 4 / Onda B]
- **`FE-GAP-025`** · `done` · — Endpoint `/datasets/stats/timeseries?metric={total|scored|embedded}&days=N` em `apps/api/app/routes/datasets.py` (zero-fill 1..365d, agrega `created_at`/`updated_at` via `date_trunc`); hook `useDatasetTimeseries` em `lib/queries.ts`; `/sources/page.tsx` Sparkline consome agora dados reais (substitui `syntheticTrend()`). [Sessão 4 / Onda B]

### 20.3. Dataset workspace — refinamento

- **`FE-GAP-030`** · `done` · — `<PaperGraph>` reescrito com React Flow lazy-loaded (`paper-graph.tsx` shell + `paper-graph-impl.tsx` lazy); pan/zoom, mini-map, Controls; nodes paper circulares com size proporcional ao log das citations; edges coloridos por relation; SR-only fallback table preservada. [Sessão 4 / Onda C]
- **`FE-GAP-031`** · `done` · — Dockerfile `infra/docker/api.Dockerfile` agora instala `--extra bio-extra` (matplotlib + scanpy + pydeseq2 + gseapy disponíveis em runtime); endpoint `/datasets/{id}/sample-matrix.png` cacheia PNG renderizado em MinIO sob `dataset/{id}/sample-matrix.{sha1[:16]}.png` (hash de id+sample_count+metadata_normalized); fallback SVG mantido para instalação default. [Sessão 4 / Onda C]
- **`FE-GAP-032`** · `done` · — Score reveal count-up 480ms em `apps/web/components/scientific/score-radial.tsx#ScoreNumber` via `useMotionValue` + `animate` framer-motion; respeita `useReducedMotion()` (set instantâneo); ease standard `[0.2, 0, 0, 1]`. [Sessão 4 / Onda C]

### 20.4. Analysis — refinamento

- **`FE-GAP-040`** · `done` · — Snakefile parser em `apps/web/lib/snakefile-parser.ts` (regex-based; suporta inline/block sections, conda/threads/shell/inputs/outputs, dependency edges via output→input matching, topological layout). `<DagViewer>` em `dag-viewer.tsx` (shell) + `dag-viewer-impl.tsx` (lazy React Flow); rota Next `/api/snakefile/[kind]/route.ts` lê do disco com whitelist; `/pipelines/[kind]` consome. Testes em `tests/snakefile-parser.test.ts` (6 testes). [Sessão 4 / Onda C]
- **`FE-GAP-041`** · `done` · — Migration `e5j6k7l8m9n0_pipeline_runs` cria tabela `pipeline_runs(id UUID, kind, started_at, finished_at, status, snakemake_log_url, params JSONB)`; modelo `app/models/pipeline_run.py`; endpoint `GET /api/v1/pipelines/runs?kind=&status=` em `app/routes/pipelines.py`; hook `usePipelineRuns` em `lib/queries.ts`; `/pipelines/[kind]` mostra tabela de runs com status badge + duração + link Snakemake log. [Sessão 4 / Onda C]
- **`FE-GAP-042`** · `done` · — `/notebooks` recebeu filter chips por kind (`de/qc/scrna/microbiome/generic`) com URL state via `nuqs` (`?kind=de`); search box por título; estado vazio contextual quando filtros ativos. [Sessão 4 / Onda C]
- **`FE-GAP-043`** · `done` · — `/notebook/[id]` agora renderiza code cells em `<MonacoEditor>` read-only (`@monaco-editor/react` carregado via `next/dynamic` `ssr: false` — fora do entry chunk); tema seguindo `next-themes`; height auto-sized por nº de linhas (cap 28); markdown cells continuam em `<MarkdownContent>`. [Sessão 4 / Onda C]

### 20.5. Operations — refinamento

- **`FE-GAP-050`** · `done` · — Endpoint SSE `GET /api/v1/events/ingestion` em `apps/api/app/routes/events.py` (Redis pubsub channel `metaomix:events:ingestion`, 15s heartbeat); `/operations/ingestion` consome via `EventSource` com reconnect exponencial (1s → 30s cap); UI mostra status dot live/connecting/offline + 50 últimos eventos. [Sessão 4 / Onda D]
- **`FE-GAP-051`** · `done` · — Endpoint `GET /api/v1/operations/ai/metrics` em `apps/api/app/routes/operations.py` agrega counters/histograms do registry Prometheus interno (chat calls, success rate, P95 latency, fallback rate, embedding cache hit rate). 5 KpiCards reais em `/operations/ai`; `useAiMetrics()` em `lib/queries.ts` (refetch 30s). [Sessão 4 / Onda D]
- **`FE-GAP-052`** · `done` · — Endpoint `GET /api/v1/health/flower` em `routes/operations.py` (cronometra `/api/workers`, retorna healthy/url/latency_ms/detail). `/operations/jobs` mostra iframe sandbox `allow-scripts allow-same-origin allow-forms` quando healthy, fallback graceful com instrução de docker compose quando off; hook `useFlowerHealth()` (refetch 30s). Setting `flower_url` adicionado em `app/config.py`. [Sessão 4 / Onda D]

### 20.6. Settings — refinamento

- **`FE-GAP-060`** · `done` · — `apps/web/components/scientific/byok-domain-switcher.tsx` com mapa `DOMAINS` per-provider, schema Zod dinâmico via `buildSchema`, `react-hook-form` resolver. Bedrock pivota para `aws_access_key_id`+`aws_secret_access_key`+`aws_session_token`+`region`; Azure pivota para `endpoint`+`deployment_name`+`embed_deployment_name`+`api_version`. Botão "Add provider" no header de `/settings/providers/page.tsx`; reutiliza `<SearchableCombobox>` (`FE-GAP-017`). Latency exibido em toast ao testar. [Sessão 4 / Onda E]
- **`FE-GAP-061`** · `done` · — `/settings/storage/page.tsx` reescrito com SegmentedSwitch 7 backends (MinIO/S3/R2/B2/Azure/GCS/LocalFS); formulário per-backend com fields apropriados; warning + checkbox de confirmação obrigatório para trocar; "Test connection" inline com validação de campos obrigatórios. [Sessão 4 / Onda E]
- **`FE-GAP-062`** · `done` · — `/settings/models/page.tsx` ganhou 3 cards preset clicáveis (Pure local · Best quality · Fast & cheap) que populam draft; 3 sections (summarize/embed/report) com dropdown provider (filtrado por `supported_tasks`) + input model; salva via `useAssignmentsMutation` (`PUT /settings/providers/assignments`). [Sessão 4 / Onda E]

### 20.7. QA — testes & CI

- **`FE-GAP-070`** · `done` · — Stories adicionadas em `apps/web/stories/`: `kpi-card`, `sparkline`, `status-dot`, `json-viewer`, `markdown-content`, `density-toggle`, `empty-state`, `metric-card` (alias). Cada uma com 3–5 estados (idle/loading/empty/success/density). Wave A já adicionou stories para `drawer`, `hover-card`, `context-menu`, `range-slider`, `multi-select`, `searchable-combobox`. Total stories: 18. [Sessão 4 / Onda F]
- **`FE-GAP-071`** · `done` · — `apps/web/tests/e2e/05-visual.spec.ts` reescrito para cobrir todas as 22 rotas em produção (search/opportunities/sources/compare/collections/reports/notebooks/pipelines+3/operations+4/settings+7); `maxDiffPixelRatio: 0.02`; rotas que retornam ≥ 400 são auto-skip; novo job CI `visual-regression` em `.github/workflows/ci.yml`. Baselines geradas no primeiro run com `--update-snapshots`. [Sessão 4 / Onda F]
- **`FE-GAP-072`** · `done` · — `vitest.config.ts` thresholds bumpados para 70% statements/lines/functions (50% branches mantido); novos testes `tests/{kpi-card,sparkline,status-dot,json-viewer,markdown-content,queries,drawer,hover-card,context-menu,range-slider,multi-select,searchable-combobox,snakefile-parser}.test.{ts,tsx}` (mais snakefile-parser); 68 testes passando. `tests/setup.ts` força `prefers-reduced-motion: reduce` para tornar count-up determinístico. [Sessão 4 / Onda F]
- **`FE-GAP-073`** · `done` · — 12 fluxos Playwright em `apps/web/tests/e2e/`: 00-onboarding, 01-ingest, 02-search, 03-dataset-detail, 04-byok, 05-visual (22 rotas), 06-save-to-collection (optimistic), 07-reorder-collection (drag-drop), 08-generate-report, 09-generate-notebook+download, 10-compare-three (via context-menu), 11-set-model-assignments, 12-sources-sync. Cada spec auto-skip se preconditions ausentes. Job CI `e2e-playwright` adicionado. [Sessão 4 / Onda F]
- **`FE-GAP-074`** · `done` · — Workflow `.github/workflows/ci.yml` job `lighthouse-a11y` agora itera sobre array de 25 rotas (22 produção + 3 pipelines/[kind]) com `--only-categories=accessibility,performance`; node post-step verifica score ≥ 95 a11y bloqueante e ≥ 95 perf como warning. Jobs novos `e2e-playwright` e `visual-regression` encadeados antes. [Sessão 4 / Onda F]

### 20.8. Performance

- **`FE-GAP-080`** · `done` · — `apps/web/next.config.ts` integra `@next/bundle-analyzer` quando `ANALYZE=true`; script `pnpm analyze` em package.json; novo `apps/web/scripts/bundle-budget.mjs` agrega chunks `main-*`/`framework-*`/`webpack-*` em gzip e falha se total > 130 KB ou se `plotly`/`reactflow`/`@react-pdf`/`monaco-editor` aparecem no entry; job CI `bundle-budget` em `.github/workflows/ci.yml` executa após `test-web`. [Sessão 4 / Onda G]
- **`FE-GAP-081`** · `done` · — `<DatasetList>` em `apps/web/app/search/search-view.tsx` usa `useVirtualizer` (`@tanstack/react-virtual`) quando `items.length > 200`; estima 168px por linha, overscan 6; container scroll com `max-h-[calc(100vh-220px)]`; lista renderizada via `transform: translateY()` para preservar scroll position. Threshold definido como constante `VIRTUALIZATION_THRESHOLD`. [Sessão 4 / Onda G]

### 20.9. P2 — refinamentos de qualidade visual (não bloqueantes)

- **`FE-GAP-100`** · `todo` · `P2` · `S`. Hover preview em DatasetCard com 400ms delay (separado do FE-GAP-020 que cobre o pane lateral). AC: tooltip rico Radix `<HoverCard>` substitui o título-only.
- **`FE-GAP-101`** · `todo` · `P2` · `S`. Toast feedback consistente em todas as mutations. AC: cada `useMutation` com `onSuccess`/`onError` emite `sonner` toast com `description` técnica em `<details>`.
- **`FE-GAP-102`** · `todo` · `P2` · `S`. Skeleton consistente em todos os componentes científicos. AC: `<DatasetCardSkeleton>`/`<KpiCardSkeleton>`/`<ScoreRadialSkeleton>` etc., zero layout shift entre loading e loaded (medido com Performance API).
- **`FE-GAP-103`** · `todo` · `P2` · `S`. Chip color por categoria biomédica em DatasetCard. AC: `disease_category` aplica `--cat-{name}` via CSS var.
- **`FE-GAP-104`** · `todo` · `P2` · `S`. `<DiseasePicker>` autocomplete UMLS-grounded em ingestion form. AC: type-ahead com fuzzy match em ontologias locais (ver `BE-AI-033`).
- **`FE-GAP-105`** · `todo` · `P2` · `M`. Footer global com versão, build hash, link feedback GitHub. AC: visível em todas as rotas no rodapé do `<main>`.
- **`FE-GAP-106`** · `todo` · `P2` · `M`. Web Vitals reporter para Prometheus local. AC: `web-vitals` package envia LCP/FID/CLS para `/api/v1/metrics/vitals`; dashboard Grafana.
- **`FE-GAP-107`** · `todo` · `P2` · `M`. Print stylesheets refinados para `/report/[id]`. AC: `@media print` esconde nav/sidebar/topbar/footer, ajusta fonts para CMYK-safe, adiciona cabeçalho/rodapé com page numbering.
- **`FE-GAP-108`** · `todo` · `P2` · `S`. ScrollRestoration: persistir state em `IndexedDB` (não `sessionStorage`) para sobreviver tab reload. AC: testes manuais comprovam.
- **`FE-GAP-109`** · `todo` · `P2` · `M`. i18n real (não só `data-lang`). AC: integração `next-intl`, strings extraídas para `messages/{en,pt-BR}.json`, switch em `/settings/preferences` aplica.
- **`FE-GAP-110`** · `todo` · `P2` · `M`. Page transitions Framer Motion entre rotas (já existe `RouteTransition` simples). AC: cross-fade + 6px translate, respeitando reduced-motion (já feito), polish de duração.
- **`FE-GAP-111`** · `todo` · `P2` · `S`. Empty states com 3 presets reais por contexto. AC: `/collections` empty state oferece "Top oncology", "Single-cell wishlist", "Rare diseases" com 1-click create.
- **`FE-GAP-112`** · `todo` · `P2` · `M`. Bulk actions em `/collections/[id]`. AC: select multiple datasets (checkbox), then "Compare", "Generate notebook", "Remove from collection".

---

## §21. Bug-fixes pós-deploy — Sessão 3

> Bugs detectados em runtime durante a Sessão 3 e corrigidos no mesmo PR. Documentados aqui para histórico e regression-test.

- **`FE-BUG-010`** · `done` · — `/dataset?_rsc=…` 404 e `/notebook?_rsc=…` 404 — breadcrumb gerava link para `/dataset` e `/notebook` (rotas só dynamic `[id]`); Next.js prefetch atingia 404. **Fix:** `NON_LINKABLE_PARENTS = {dataset, notebook, report}` em `topbar.tsx#buildBreadcrumb`.
- **`FE-BUG-011`** · `done` · — `POST /api/v1/datasets/{id}/explain` 502 + `POST /api/v1/reports` 502 — Ollama config padrão `qwen2.5:7b` não instalado (usuário tem `qwen3:8b`); `/api/chat` 404 → `ProviderUnavailableError` 502. **Fix:** `OllamaProvider._resolve_chat_model()` lista via `/api/tags` e substitui pelo primeiro chat-capable da família.
- **`FE-BUG-012`** · `done` · — `GET /api/v1/notebooks/{id}/download` 500 — `UnicodeEncodeError 'latin-1'` no header `Content-Disposition` por em-dash no título. **Fix:** sanitização ASCII-only em `routes/notebooks.py`.
- **`FE-BUG-013`** · `done` · — `GET /api/v1/datasets/{id}/sample-matrix.png` 501 — matplotlib não instalado no container (`bio-extra` group opcional). **Fix:** fallback SVG nativo em `routes/datasets.py#_render_matrix_svg` com palette HSL determinística (sha256 do dataset id).
- **`FE-BUG-014`** · `done` · — `/docs/scoring` 404, `/docs/ingestion` 404 — links apontavam para rotas internas inexistentes (Docusaurus está em `apps/docs/` standalone). **Fix:** trocados por links externos GitHub.md em `opportunities/page.tsx`, `dataset/[id]/page.tsx`, `sources/page.tsx` com `target="_blank" rel="noopener noreferrer"`.
- **`FE-BUG-015`** · `done` · — `DialogContent requires DialogTitle` warning (Radix a11y) — command palette sem title. **Fix:** adicionado `<DialogPrimitive.Title sr-only>` + `<DialogPrimitive.Description sr-only>` no `command-palette-provider.tsx`.
- **`FE-BUG-016`** · `done` · — Build do web falhava em `compare/page.tsx` e `operations/ingestion/page.tsx` por usar `useQueryState` (nuqs) sem `<Suspense>` (Next 15 prerender bail). **Fix:** wrapper `<Suspense fallback={<Skeleton/>}>` em ambas.
- **`FE-BUG-017`** · `done` · — `markdown-content.tsx` TS error em `code` component (incompatibilidade com tipo `ExtraProps` do react-markdown). **Fix:** props inferidos pela lib, narrow via cast `as { className?: string; children?: React.ReactNode }`, distingue inline vs block via presença de `language-` no className.
- **`FE-BUG-018`** · `done` · — `volcano-plot-embed.tsx` TS error com `lazy()` sem types — react-plotly.js sem declaração. **Fix:** tipo `PlotlyComponentProps` explícito + `@ts-expect-error` por import dinâmico.
- **`FE-BUG-019`** · `done` · — Focus ring vazando do input do command palette (2px outline + 2px shadow-ring = 4px de "saída" alta acima/abaixo do input). **Fix:** filtro CSS global em `globals.css` `input:focus-visible, textarea:focus-visible, select:focus-visible, [cmdk-input]:focus-visible { box-shadow: none }`. Defesa em profundidade no `CommandInput` com `focus:!shadow-none focus-visible:!shadow-none`.
- **`FE-BUG-020`** · `done` · — `EmbeddingRequest`/`EmbeddingResponse` `NameError` em runtime no `provider_registry.embed_with_fallback` — estavam apenas em `if TYPE_CHECKING:`. **Fix:** movido para import normal em `ai/providers/registry.py`.
- **`FE-BUG-021`** · `done` · — `EmbeddingCache` `TypeError: encode() argument 'encoding' must be str, not None` no Redis async. **Fix:** removido `encoding=None`, mantido `decode_responses=False` em `ai/embedding_cache.py`.
- **`FE-BUG-022`** · `done` · — Variant `primary` inexistente em `<Button>` causava TS error em `/collections`. **Fix:** trocado para `default`.
- **`FE-BUG-023`** · `done` · — `Heading` dinâmico em `report/[id]/page.tsx` falhava TS check (`Tag = "h${level}" as keyof IntrinsicElements`). **Fix:** if/else explícito por level.
- **`FE-BUG-024`** · `done` · — Next 15 + `@tanstack/react-table` v8 ESM-only file não parseado pelo barrel-optimizer. **Fix:** `transpilePackages: ["@tanstack/react-table", "@dnd-kit/core", "@dnd-kit/sortable", "@dnd-kit/utilities", "@react-pdf/renderer"]` em `next.config.ts`.
- **`FE-BUG-025`** · `done` · — Import circular `routes → main → routes` quando `routes/datasets.py` importava `endpoint_rate_limit` que importava `app.main.limiter`. **Fix:** extraído `app/limiter.py` standalone.
- **`FE-BUG-026`** · `done` · — `routes/settings_api.py` `NameError: ApiModel` em `AuditEntryRead` por import faltando. **Fix:** adicionado `from app.schemas.common import ApiModel`.

---

## §22. Roadmap próxima sessão (Sessão 4)

> Propósito: fechar todos os **35 P1 abertos** (DOC-011 dependendo de gravação humana + 34 do §20, distribuídos em 8 ondas A–H) e abrir terreno para P2 (51 originais + 13 novos = 64 itens).

### 22.1. Onda A — Frontend dívida técnica (8 itens · ~1 sessão)

`FE-GAP-010` openapi-typescript codegen · `FE-GAP-011` density-aware nas primitivas · `FE-GAP-012` `<Drawer>` · `FE-GAP-013` `<HoverCard>` · `FE-GAP-014` `<ContextMenu>` · `FE-GAP-015` `<RangeSlider>` dual · `FE-GAP-016` `<MultiSelect>` typeahead · `FE-GAP-017` `<SearchableCombobox>`.

### 22.2. Onda B — Discover refinement (6 itens · ~3 dias)

`FE-GAP-020` hover preview pane · `FE-GAP-021` grid/table toggle · `FE-GAP-022` j/k nav · `FE-GAP-023` infinite scroll · `FE-GAP-024` `/sources/status` endpoint + ADR-0003 · `FE-GAP-025` sparkline 30d real (timeseries endpoint).

### 22.3. Onda C — Workspace + Analysis (5 itens · ~1 sessão)

`FE-GAP-030` PaperGraph React Flow · `FE-GAP-031` matplotlib em prod · `FE-GAP-032` score reveal animation · `FE-GAP-040` DagViewer Snakefile parser · `FE-GAP-041` pipeline runs history.

### 22.4. Onda D — Operations realtime (3 itens · ~3 dias)

`FE-GAP-050` SSE ingestion live · `FE-GAP-051` AI metrics endpoint · `FE-GAP-052` Flower iframe sandbox.

### 22.5. Onda E — Settings (3 itens · ~3 dias)

`FE-GAP-060` BYOK domain switcher · `FE-GAP-061` storage form completo · `FE-GAP-062` model selector por task.

### 22.6. Onda F — QA fechamento (5 itens · ~1 sessão)

`FE-GAP-070` Storybook 8 stories · `FE-GAP-071` visual regression baseline · `FE-GAP-072` Vitest 70% · `FE-GAP-073` 12 e2e Playwright · `FE-GAP-074` Lighthouse 22 rotas em CI.

### 22.7. Onda G — Performance (2 itens · ~2 dias)

`FE-GAP-080` bundle analyzer · `FE-GAP-081` virtualização /search.

### 22.8. Onda H — Vídeo demo (1 item)

`DOC-011` permanece `in_progress` — entregar gravação humana ou re-categorizar como P2 na sessão 4.

**Saída da Sessão 4:** v0.2.0-beta com paridade completa entre frontend e backend, suite de testes ≥ 70% statements + 12 e2e + visual regression em 22 rotas + Lighthouse a11y ≥ 95 enforced em CI bloqueante. Pronta para P2 (multi-user auth, Sentry BYOK, Tauri bundle, Reactome/UniProt/Figshare/ArrayExpress, etc.).

### 22.9. Critérios de pronto para v0.2.0-beta

| Domínio | Critério mensurável |
|---|---|
| Backend coverage | `pytest --cov=app --cov-fail-under=80` verde com novos testes para SSE endpoints. |
| Frontend coverage | `vitest --coverage` ≥ 70% statements / ≥ 50% branches. |
| E2E | `playwright test` 12/12 verde em CI contra `docker compose up`. |
| Visual regression | 22 rotas baseline commitadas, diff ≤ 2% em CI. |
| A11y | Lighthouse accessibility ≥ 95 em todas as 22 rotas. |
| Storybook | axe-core zero violation crítica em todos os componentes scientific + UI. |
| Bundle | `app.js` entry < 130 KB gz. Plotly/React-Flow/React-PDF/Monaco fora do entry chunk. |
| Migrations | `alembic upgrade head && alembic downgrade -1 && alembic upgrade head` funciona em CI. |
| Stack health | `docker compose up -d` → 8/8 containers healthy em ≤ 60s no host de CI. |
| Docs | `pnpm --filter @metaomix/docs build` verde, deploy em GitHub Pages. |

---

## §17. Princípios para mexer neste documento

1. **Cada PR que fecha um item atualiza este arquivo** (status → `done`, adiciona commit hash).
2. **Não criar item sem AC binário.** Se não consegue escrever um teste, refine.
3. **Não promover P3 → P0 sem ADR.** Promoção exige justificativa.
4. **Items P0 nunca esperam mais que 2 sessões.** Se esperar, escala.
5. **Items duplicados ou superados** ficam aqui com `status: superseded by <ID>`.
6. **Total de items abertos > 200 = sinal de scope creep.** Fechar/agrupar antes de adicionar.

---

## §18. O que **não** está neste backlog (e por quê)

- **Anything outside `metaomix-project.md` §22 scope** (drug repurposing, protein design, wet-lab orchestration). Política de biossegurança em `SECURITY.md`.
- **Pivot para enterprise SaaS.** Decisão de produto, não técnica — fora do escopo.
- **Dependências comerciais não-OSS** sem ADR aprovando.
- **Frameworks alternativos** (Vue, Svelte, Django, etc.) — STACK.md vinculante.

---

> **BACKLOG.md é vinculante junto com STACK.md e FRONTEND.md.** Mudanças significativas neste arquivo (adicionar P0, mudar prioridade, adicionar área §) exigem aprovação de 2 maintainers via PR.
