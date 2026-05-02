# STACK.md — BioGoldmine / METAOMIX

> **Stack técnico oficial, atômico e justificado.**
> O projeto é **100% local-first**: roda inteiramente na máquina do usuário, sem chaves obrigatórias, sem telemetria, sem dependência de SaaS. Provedores de cloud (Anthropic, OpenAI, AWS, Resend, etc.) são **estritamente opcionais**, ativados via painel **Settings** com **BYOK** (*Bring Your Own Key*) e chaves criptografadas no disco do usuário.
> Toda decisão neste documento é vinculante. Toda alternativa rejeitada é nomeada com motivo. Toda dependência tem versão, gerenciador, comando de instalação e papel funcional.

---

## Sumário

0. [Princípios fundamentais (local-first absoluto)](#0-princípios-fundamentais-local-first-absoluto)
1. [Modelo de execução: o que roda na máquina do usuário](#1-modelo-de-execução-o-que-roda-na-máquina-do-usuário)
2. [Estrutura do monorepo](#2-estrutura-do-monorepo)
3. [Versionamento de runtime](#3-versionamento-de-runtime)
4. [Frontend (`apps/web`)](#4-frontend-appsweb)
5. [Backend API (`apps/api`)](#5-backend-api-appsapi)
6. [Workers e jobs assíncronos](#6-workers-e-jobs-assíncronos)
7. [Banco de dados e armazenamento (tudo local)](#7-banco-de-dados-e-armazenamento-tudo-local)
8. [Camada de IA / NLP (Ollama default + BYOK)](#8-camada-de-ia--nlp-ollama-default--byok)
9. [Bioinformática (`apps/api/app/bio` e `notebooks/`)](#9-bioinformática-appsapiappbio-e-notebooks)
10. [Pipelines e workflows reproduzíveis](#10-pipelines-e-workflows-reproduzíveis)
11. [Fontes de dados externas (APIs científicas públicas)](#11-fontes-de-dados-externas-apis-científicas-públicas)
12. [BYOK — gestão local de chaves de terceiros](#12-byok--gestão-local-de-chaves-de-terceiros)
13. [Distribuição: Docker Compose hoje, Tauri amanhã](#13-distribuição-docker-compose-hoje-tauri-amanhã)
14. [Observabilidade local (zero telemetria externa)](#14-observabilidade-local-zero-telemetria-externa)
15. [Tooling de desenvolvimento](#15-tooling-de-desenvolvimento)
16. [Qualidade, testes e CI/CD](#16-qualidade-testes-e-cicd)
17. [Segurança e biossegurança](#17-segurança-e-biossegurança)
18. [Documentação e governança open source](#18-documentação-e-governança-open-source)
19. [Pinning, lockfiles e reprodutibilidade](#19-pinning-lockfiles-e-reprodutibilidade)
20. [Quickstart](#20-quickstart)
21. [Matriz de decisão](#21-matriz-de-decisão)
22. [Roadmap de adoção do stack por sessão](#22-roadmap-de-adoção-do-stack-por-sessão)
23. [Apêndice A — deploy multi-usuário opcional (self-hosted)](#23-apêndice-a--deploy-multi-usuário-opcional-self-hosted)

---

## 0. Princípios fundamentais (local-first absoluto)

| # | Princípio | Implicação técnica |
|---|---|---|
| 1 | **100% local por padrão** | Stack inteiro sobe com `docker compose up`. Nenhum serviço SaaS é obrigatório. Sem chaves de terceiros, todas as funcionalidades essenciais funcionam: ingestão, scoring, embeddings, busca semântica, sumarização, geração de relatório, export. |
| 2 | **BYOK estritamente opt-in** | Anthropic, OpenAI, AWS, Resend, Sentry, etc. só funcionam se o usuário ir em **Settings** e colar a chave. Chaves são criptografadas no disco do usuário (ver §12). |
| 3 | **Zero telemetria externa** | Nada sai da máquina do usuário sem consentimento explícito. Sem analytics, sem error tracking remoto, sem "phone home". As únicas chamadas externas em modo default são para APIs científicas públicas (NCBI, EBI) — declaradas e auditáveis. |
| 4 | **Open source primeiro** | Toda dependência crítica tem licença OSI-approved compatível com Apache-2.0. Nada de SSPL/BSL no caminho crítico. |
| 5 | **Reprodutível por construção** | Lockfiles versionados, imagens Docker pin-by-digest, Actions pin-by-SHA, Snakemake/Nextflow para workflows científicos, seeds determinísticos em IA. |
| 6 | **Type-safe ponta-a-ponta** | Pydantic v2 no backend, TypeScript estrito no frontend, contratos sincronizados via OpenAPI. Schema é fonte da verdade. |
| 7 | **Cientificamente rigoroso** | Toda análise é determinística (seeds), versionada (git) e auditável (logs estruturados + lineage de dados). |
| 8 | **Biosseguro by-design** | Filtros estáticos e em runtime para conteúdo dual-use, com a mesma força com modelos locais e remotos (ver §17). |
| 9 | **Soberania de dados** | O usuário é dono dos dados gerados. Banco, embeddings, relatórios, notebooks — tudo em diretórios do usuário. Export e backup nativos. Zero lock-in. |
| 10 | **Custo zero para o usuário final** | Sem assinatura. Sem chave obrigatória. Sem cloud obrigatória. Funciona em laptop modesto (8GB RAM mínimo, 16GB recomendado para LLM local). |

---

## 1. Modelo de execução: o que roda na máquina do usuário

```text
                 ┌──────────────────────────────────────────────────┐
                 │             Máquina do usuário                    │
                 │                                                   │
                 │   ┌───────────────┐      ┌─────────────────┐      │
                 │   │ Frontend Next │──┐   │ Backend FastAPI │      │
                 │   │ localhost:3000│  │   │ localhost:8000  │      │
                 │   └───────────────┘  │   └────────┬────────┘      │
                 │                      │            │               │
                 │                      └────────────┘               │
                 │                                   │               │
                 │   ┌───────────┐  ┌───────────┐    │               │
                 │   │ Postgres  │  │  Redis    │◄───┤               │
                 │   │ +pgvector │  │           │    │               │
                 │   └───────────┘  └───────────┘    │               │
                 │   ┌───────────┐  ┌───────────┐    │               │
                 │   │  MinIO    │  │  Ollama   │◄───┤               │
                 │   │  (S3 API) │  │ (LLM)     │    │               │
                 │   └───────────┘  └───────────┘    │               │
                 │   ┌───────────┐  ┌───────────┐    │               │
                 │   │  Worker   │  │  Beat     │◄───┘               │
                 │   │  (Celery) │  │  (cron)   │                    │
                 │   └───────────┘  └───────────┘                    │
                 │                                                   │
                 └─────────────┬─────────────────────────────────────┘
                               │ (somente APIs científicas públicas)
                               ▼
                 ┌─────────────────────────────────────┐
                 │  NCBI Entrez · EBI · Zenodo · iCite │
                 └─────────────────────────────────────┘
                               ▲ (somente se usuário colar chave em Settings)
                 ┌─────────────┴─────────────────────────────────────┐
                 │  BYOK opcional: Anthropic · OpenAI · AWS · etc.   │
                 └───────────────────────────────────────────────────┘
```

Tudo dentro da caixa "Máquina do usuário" sobe com **um único `docker compose up`**.

---

## 2. Estrutura do monorepo

**Ferramenta:** `pnpm workspaces` + `Turborepo` (cache de build) + `uv workspaces` (Python).

```text
metaomix/
├── apps/
│   ├── web/                       # Next.js 15 (App Router)
│   └── api/                       # FastAPI (Python 3.12)
├── packages/
│   ├── shared-types/              # Tipos TS gerados de OpenAPI
│   ├── ui/                        # Componentes shadcn customizados
│   └── eslint-config/
├── pipelines/
│   ├── snakemake/                 # Workflows
│   └── notebooks/                 # Templates Jupyter parametrizados
├── infra/
│   ├── docker/                    # Dockerfiles
│   └── compose/                   # docker-compose.yml e overrides
├── docs/
│   ├── adr/                       # Architecture Decision Records
│   ├── scoring.md
│   ├── safety.md
│   └── settings.md                # BYOK e configuração
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
├── docker-compose.yml             # Stack local completo (default)
├── docker-compose.gpu.yml         # Override com Ollama GPU
├── docker-compose.dev.yml         # Override com volumes de dev
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
├── README.md
├── LICENSE                        # Apache-2.0
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
└── GOVERNANCE.md
```

Convenção de armazenamento de dados do usuário (definida no `docker-compose.yml`):

```text
$XDG_DATA_HOME/metaomix/        (Linux)   ~/Library/Application Support/metaomix/  (macOS)
├── postgres/                   # volume Postgres
├── redis/                      # volume Redis
├── minio/                      # volume MinIO (storage S3-like)
├── ollama/                     # modelos LLM baixados
├── hf-cache/                   # cache HuggingFace (sentence-transformers, scispacy)
├── notebooks/                  # notebooks gerados
├── reports/                    # relatórios exportados
└── secrets/                    # chaves criptografadas (BYOK)
```

---

## 3. Versionamento de runtime

**Gerenciador:** [`mise`](https://mise.jdx.dev/) (substitui asdf/nvm/pyenv com um único binário rápido).

```toml
# .mise.toml (raiz do repo)
[tools]
python = "3.12.7"
node = "22.11.0"
pnpm = "9.15.0"
uv = "0.5.11"
```

| Runtime | Versão pinada | Justificativa |
|---|---|---|
| Python | **3.12.7** | Estável, `pydantic-core` otimizado, `asyncio` maduro. Evitar 3.13 até numpy/scanpy darem suporte oficial. |
| Node.js | **22.x LTS** | LTS até abr/2027, suporte nativo a `--watch`, `fetch`, test runner. |
| pnpm | **9.15+** | Workspaces eficientes, hardlinks, `--frozen-lockfile`. |
| uv | **0.5+** | 10–100× mais rápido que pip, lockfile universal. |

Tudo o mais (Postgres, Redis, MinIO, Ollama) roda em containers — não exige instalação no host.

---

## 4. Frontend (`apps/web`)

**Stack mestre:** Next.js 15 + React 19 + TypeScript estrito + Tailwind v4 + shadcn/ui.

> **Modo de execução local:** o frontend roda em `localhost:3000` durante desenvolvimento (`pnpm dev`) e em produção local também via container Next.js (`output: 'standalone'`). Nenhuma dependência de Vercel, Cloudflare ou CDN externa.

### 4.1. Núcleo

| Pacote | Versão | Papel |
|---|---|---|
| `next` | `^15.1.0` | App Router, Server Components, Server Actions |
| `react` / `react-dom` | `^19.0.0` | UI lib |
| `typescript` | `^5.6.0` | `strict: true` + `noUncheckedIndexedAccess` |

### 4.2. UI

| Pacote | Papel |
|---|---|
| `tailwindcss@^4` | Utility CSS, build instantâneo via Lightning CSS |
| `shadcn/ui` (CLI, copy-paste) | Primitivos Radix auditáveis — você é dono do código |
| `@radix-ui/react-*` | A11y por padrão |
| `lucide-react` | Ícones tree-shakable |
| `next-themes` | Dark/light sem flash |
| `clsx` + `tailwind-merge` | `cn()` helper |
| `class-variance-authority` | Variants tipados |
| `tailwindcss-animate` | Animações |
| `sonner` | Toasts |

### 4.3. Dados, estado, formulários

| Pacote | Papel |
|---|---|
| `@tanstack/react-query@^5` | Server-state cache |
| `@tanstack/react-table@^8` | Data grids para tabelas científicas |
| `@tanstack/react-virtual@^3` | Virtualização (10k+ datasets) |
| `zustand@^5` | Estado UI global |
| `nuqs@^2` | Estado em URL — filtros shareáveis |
| `react-hook-form@^7` | Forms |
| `zod@^3.23` | Validação compartilhada com backend |
| `@hookform/resolvers` | Bridge Zod↔RHF |

### 4.4. Visualização científica

| Pacote | Caso de uso |
|---|---|
| `recharts@^2` | Gráficos básicos (volcano simples, score breakdown) |
| `@visx/*` | Heatmaps, customizações avançadas |
| `@xyflow/react@^12` | Grafos paper↔dataset com pan/zoom |
| `cytoscape` + `react-cytoscapejs` | Redes biológicas grandes (>500 nós) |
| `plotly.js-dist-min` (lazy) | Plots interativos pesados |
| `d3-scale` `d3-array` `d3-color` | Utilitários numéricos |

### 4.5. Markdown e relatórios

| Pacote | Papel |
|---|---|
| `react-markdown@^9` | Render de relatórios |
| `remark-gfm` | Tabelas, task lists |
| `rehype-highlight` | Syntax highlight |
| `rehype-katex` + `remark-math` | Fórmulas (Opportunity Score) |
| `@react-pdf/renderer` | Export PDF |

### 4.6. Auth no modo local

**Default:** sem auth. App é single-user na máquina do usuário (modelo "Obsidian/Logseq").
**Multi-usuário no mesmo host:** opt-in via Settings → ativar auth local com `argon2` + sessão server-only via cookie httpOnly.
**Auth multi-tenant ou OAuth:** apenas em deploy multi-usuário (ver Apêndice A).

Pacote: `next-auth@^5` (Auth.js) — só carregado se auth ativada.

### 4.7. Convenções

- **Server-component por padrão**, `'use client'` só onde precisa de interatividade.
- App Router com loading/error/not-found em cada segmento.
- Imagens: `next/image` com `sharp` no servidor.
- Fonts: `next/font` self-hosted com `Inter` (UI) e `JetBrains Mono` (IDs como `GSE123456`).
- **Sem chamadas a CDN externa em runtime.** Fonts, ícones, estilos — tudo bundled.

---

## 5. Backend API (`apps/api`)

**Stack mestre:** FastAPI + Pydantic v2 + SQLAlchemy 2 (async) + uv.

### 5.1. Núcleo

| Pacote | Versão | Papel |
|---|---|---|
| `fastapi` | `>=0.115` | Framework HTTP |
| `pydantic` | `>=2.10` | Modelagem + validação |
| `pydantic-settings` | `>=2.7` | Config via env vars |
| `uvicorn[standard]` | `>=0.32` | ASGI server (dev e prod local) |
| `gunicorn` | `>=23.0` | Process manager (apenas em deploy multi-usuário) |
| `httpx` | `>=0.28` | Cliente HTTP async |
| `tenacity` | `>=9.0` | Retry com backoff exponencial |
| `python-multipart` | `>=0.0.20` | Uploads |
| `orjson` | `>=3.10` | JSON serializer rápido |

### 5.2. Persistência

| Pacote | Papel |
|---|---|
| `sqlalchemy[asyncio]@^2.0` | ORM 2.0 async |
| `asyncpg@^0.30` | Driver Postgres |
| `alembic@^1.14` | Migrations |
| `pgvector@^0.3` | Cliente pgvector |
| `psycopg[binary]` | Driver sync (apenas Alembic) |

### 5.3. CLI / admin

| Pacote | Papel |
|---|---|
| `typer@^0.15` | CLI (`metaomix-cli ingest geo --term "alzheimer"`) |
| `rich@^13` | Output formatado |

### 5.4. Logging local

| Pacote | Papel |
|---|---|
| `structlog@^24.4` | Logs JSON em stdout e/ou arquivo local |
| `opentelemetry-api` + `-sdk` | Traces — exporter local apenas (Tempo no compose, opcional) |
| `opentelemetry-instrumentation-fastapi` | Auto-instrumenta FastAPI |
| `opentelemetry-instrumentation-sqlalchemy` | Auto-instrumenta queries |

> **Importante:** **nenhum exporter remoto** (Sentry, Honeycomb, Datadog) é instalado por padrão. Em §12 explicamos o caminho BYOK para ativar essas integrações via Settings.

### 5.5. Segurança / rate limiting

| Pacote | Papel |
|---|---|
| `slowapi@^0.1.9` | Rate limit (proteção mesmo em uso local — evitar martelar APIs externas) |
| `cryptography@^44` | Criptografia das chaves BYOK (ver §12) |
| `argon2-cffi` | Hash de senha (modo multi-user opcional) |
| `python-jose[cryptography]` | JWT (apenas se auth ativa) |

### 5.6. Convenções

- **Schema é a verdade:** modelos Pydantic em `app/schemas/`, modelos SQLAlchemy em `app/models/`. Mapping explícito.
- **OpenAPI exportado:** CI gera `openapi.json` → frontend gera tipos com `openapi-typescript`.
- **Endpoints versionados:** `/api/v1/...`.
- **Erros tipados:** `app.errors.AppError` com código semântico.

```text
apps/api/app/
├── main.py
├── config.py
├── routes/
│   ├── datasets.py
│   ├── search.py
│   ├── score.py
│   ├── reports.py
│   ├── settings.py            # GET/PUT BYOK + preferências
│   └── health.py
├── models/                    # SQLAlchemy
├── schemas/                   # Pydantic
├── services/
│   ├── ingestion/
│   ├── scoring/
│   ├── search/
│   └── reports/
├── ai/
│   ├── providers/             # ollama, anthropic, openai, ...
│   ├── embeddings/
│   ├── ner/
│   └── prompts/
├── bio/
├── settings_store/            # criptografia das chaves BYOK
├── workers/
├── db/
│   ├── session.py
│   └── migrations/
└── errors.py
```

---

## 6. Workers e jobs assíncronos

**Escolhido:** **Celery 5.4 + Redis** (broker e result backend), tudo no Compose local.
**Rejeitado:** RQ (sem cron robusto), ARQ (async-native mas comunidade pequena), Procrastinate (Postgres-backed, atraente mas menos provado para workloads de ingestão pesada).

| Pacote | Papel |
|---|---|
| `celery@^5.4` | Task queue |
| `redis@^5.2` (Python) | Cliente |
| `flower@^2.0` | Dashboard local em `localhost:5555` |
| `redbeat@^2.3` | Cron persistido em Redis |

**Filas:**
- `ingestion` — coleta GEO/PubMed
- `ai-cpu` / `ai-gpu` — embeddings, sumarização local
- `ai-cloud` — chamadas BYOK (apenas se chave configurada)
- `reports` — geração de relatórios
- `maintenance` — re-scoring noturno, refresh de citações

---

## 7. Banco de dados e armazenamento (tudo local)

### 7.1. PostgreSQL 16 + pgvector

**Imagem:** `pgvector/pgvector:pg16` (já com extensão).
**Volume:** `~/.local/share/metaomix/postgres` (Linux) — todos os dados ficam no disco do usuário.
**Porta exposta:** `127.0.0.1:5432` (apenas loopback — nunca exposto à rede).

**Extensões:**

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS btree_gin;
```

**Index strategy:**
- B-tree em FKs e colunas filtráveis.
- GIN com `pg_trgm` para fuzzy search.
- Full-text search com `tsvector` materializado (trigger).
- HNSW em `pgvector` (`vector_cosine_ops`, `m=16`, `ef_construction=64`).

### 7.2. Redis 7

Local. Papéis: broker Celery, cache de queries, rate limiter, lock distribuído, cron schedules (RedBeat).
Porta `127.0.0.1:6379`. `maxmemory-policy allkeys-lru`.

### 7.3. Object storage local

**Default:** **MinIO** no Compose (S3-compatível).
**Porta:** `127.0.0.1:9000` (API) e `127.0.0.1:9001` (console).
**Volume:** `~/.local/share/metaomix/minio`.

**Alternativa para usuários minimalistas:** filesystem local plain — implementar `app/storage/local_fs.py` que satisfaz a mesma interface. Selecionável em Settings (`STORAGE_BACKEND=local_fs|minio|s3|r2|b2|azure|gcs`).

**BYOK opcional:** o usuário pode apontar para AWS S3, Cloudflare R2, Backblaze B2, Azure Blob, GCS. Ver §12.

### 7.4. SQLite

Apenas para testes unitários rápidos do backend. **Não é modo de produção** — o usuário sempre roda com Postgres no Compose.

### 7.5. DuckDB (analítica embutida)

`duckdb@^1.1` no Python para análises ad-hoc sobre arquivos GEO SOFT/CSV/Parquet em notebooks gerados. **In-process**, sem servidor — perfeito para local-first.

---

## 8. Camada de IA / NLP (Ollama default + BYOK)

A premissa é **rigorosa**: o usuário não precisa de chave de API alguma para usar o BioGoldmine. Sumarização, embeddings, NER, busca semântica — tudo roda localmente, com modelos baixados sob demanda.

### 8.1. Provedor de LLM padrão: **Ollama** (local)

**Imagem:** `ollama/ollama:latest` (com override `docker-compose.gpu.yml` para CUDA).
**Volume:** `~/.local/share/metaomix/ollama` — modelos baixados ficam aqui.
**Porta:** `127.0.0.1:11434`.

**Modelos recomendados (catálogo curado, baixados sob demanda pelo usuário em Settings → Models):**

| Tier | Modelo | RAM | Caso de uso |
|---|---|---|---|
| **Mínimo** | `llama3.2:3b` ou `qwen2.5:3b` | ~3 GB | Sumário curto, classificação |
| **Padrão** | `qwen2.5:7b` ou `mistral-small:24b` (Q4) | 6–14 GB | Relatório completo, NER, explicação de score |
| **Avançado** | `qwen2.5:14b` ou `qwen2.5:32b` | 16–32 GB | Reasoning científico mais robusto |
| **Topo** | `llama3.3:70b` (quantizado) | 40+ GB ou GPU | Apenas em workstations |

A página **Settings → Models** lista modelos sugeridos, mostra tamanho e RAM exigida, e permite o usuário baixar com 1 clique (chama `POST /api/ollama/pull`). Permite também adicionar **qualquer modelo** disponível no registry Ollama ou GGUF custom.

### 8.2. Embeddings — locais por padrão

**Estratégia:** `sentence-transformers` rodando in-process no worker Celery, com cache em `~/.local/share/metaomix/hf-cache`.

**Tier 1 — domain-specific biomédico (default):**

| Modelo | Dim | Licença | Uso |
|---|---|---|---|
| `pritamdeka/S-PubMedBert-MS-MARCO` | 768 | MIT | **Padrão.** Pares query–passage de PubMed. Excelente para descoberta de datasets. |
| `microsoft/BiomedNLP-PubMedBERT-base-uncased-abstract-fulltext` | 768 | MIT | Fallback. |
| `dmis-lab/biobert-v1.1` | 768 | Apache-2.0 | Histórico, ainda relevante. |
| `allenai/scibert_scivocab_uncased` | 768 | Apache-2.0 | Texto científico geral. |

**Tier 2 — general-purpose:**

| Modelo | Dim | Uso |
|---|---|---|
| `sentence-transformers/all-MiniLM-L6-v2` | 384 | Default leve (~80 MB) |
| `BAAI/bge-large-en-v1.5` | 1024 | Alta qualidade quando GPU disponível |

**Embeddings via Ollama (alternativa):** `ollama pull nomic-embed-text` ou `mxbai-embed-large`. Selecionável em Settings.

**Frameworks:**
- `sentence-transformers@^3.3`
- `transformers@^4.46`
- `torch@^2.5` (CUDA 12.1+ se GPU disponível, CPU caso contrário — funciona em qualquer caso)
- `accelerate` (multi-GPU se aplicável)
- `optimum` + `onnxruntime` para acelerar inference em CPU

### 8.3. Provedores BYOK (opt-in via Settings)

**Nenhum destes é instalado/usado por padrão.** O usuário cola a chave em **Settings → AI Providers** e seleciona o provedor preferido por tarefa (sumarização, embeddings, NER cloud).

| Provedor | Pacote | Modelos relevantes |
|---|---|---|
| **Anthropic Claude** | `anthropic@^0.40` | `claude-haiku-4-5`, `claude-sonnet-4-6`, `claude-opus-4-7` |
| **OpenAI** | `openai@^1.57` | `gpt-4.1`, `o1`, embeddings `text-embedding-3-large` |
| **Groq** | `groq@^0.13` | Inference ultra-rápida de modelos abertos |
| **Mistral** | `mistralai@^1.2` | `mistral-large-latest`, embeddings `mistral-embed` |
| **Google Gemini** | `google-generativeai@^0.8` | `gemini-2.0-flash`, `gemini-2.0-pro` |
| **AWS Bedrock** | `boto3@^1.35` | Acesso a Claude, Llama, Titan via AWS |
| **Azure OpenAI** | `openai@^1.57` (com `base_url`) | Modelos OpenAI via Azure |
| **Cohere** | `cohere@^5.13` | Re-ranking, embeddings multilingues |
| **DeepInfra / Fireworks / Together AI** | `openai@^1.57` (compatível) | Modelos abertos hospedados |

**Abstração interna:** `app/ai/providers/base.py` define `Protocol` com `summarize`, `embed`, `chat`, `classify`. Cada provedor implementa a mesma interface. Seleção por tarefa via Settings:

```python
# Pseudo
class ProviderSelector:
    def get(self, task: Literal["summarize","embed","ner"]) -> Provider:
        cfg = settings_store.get(f"ai.{task}.provider")
        # default = "ollama" se nada configurado
        return REGISTRY[cfg]()
```

**Política de fallback:** se o provedor cloud configurado falhar, **fallback automático para Ollama local** (com aviso visível ao usuário). O app nunca quebra por falta de internet.

### 8.4. Saídas estruturadas

| Pacote | Papel |
|---|---|
| `instructor@^1.7` | Wrapper Pydantic — JSON válido garantido em qualquer provedor |
| `outlines@^0.1` | Constrained decoding em modelos locais (alternativa quando `instructor` não suporta o backend) |

### 8.5. NER científico e ontologias (100% local)

| Pacote | Papel |
|---|---|
| `spacy@^3.8` | Pipeline NLP base |
| `scispacy@^0.5.5` | Modelos biomédicos: `en_core_sci_lg`, `en_ner_bionlp13cg_md`, `en_ner_bc5cdr_md` |
| `scispacy[entity-linker]` | Linka termos a UMLS / MeSH |
| `gilda@^1.3` | Grounding rápido de termos biomédicos |
| `pyobo@^0.10` | Acesso a ontologias (Mondo, HPO, MeSH, DOID) |
| `oaklib@^0.6` | Ontology Access Kit — queries unificadas |

Todas as ontologias (Mondo, HPO, EFO, OBI, CL, UBERON, MeSH) são baixadas no primeiro uso e **cacheadas localmente**. Sem chamadas externas em uso normal.

### 8.6. Vector search

**pgvector** com índice HNSW. Tudo no Postgres local. Não há vector DB externo.

### 8.7. Orquestração de pipelines IA

- **Não usar LangChain/LlamaIndex no início.** Começar com código direto (`httpx` + `instructor`).
- Adotar `LlamaIndex` apenas se for criar um RAG genuíno sobre o corpus de papers (não é prioridade no MVP).

---

## 9. Bioinformática (`apps/api/app/bio` e `notebooks/`)

Toda biblioteca aqui roda local. Cache de anotações também (Ensembl, MyGene) em `~/.local/share/metaomix/bio-cache`.

### 9.1. Acesso a dados públicos

| Pacote | Papel |
|---|---|
| `biopython@^1.84` | Entrez API (GEO, PubMed, BioProject) |
| `pysradb@^2.4` | SRA queries |
| `geoparse@^2.0` | Parse GEO SOFT/MINiML |
| `mygene@^3.2` | Anotação de genes |

### 9.2. Análise omics

| Pacote | Papel |
|---|---|
| `pandas@^2.2` | DataFrames |
| `numpy@^2.1` | Arrays |
| `scipy@^1.14` | Estatística |
| `scikit-learn@^1.5` | ML clássico |
| `statsmodels@^0.14` | Modelos estatísticos |
| `pyranges@^0.1` | Intervalos genômicos |

### 9.3. Single-cell

| Pacote | Papel |
|---|---|
| `scanpy@^1.10` | Análise scRNA-seq |
| `anndata@^0.11` | Estrutura de dados canônica |
| `cellxgene-census` | Acesso ao CZI Cell Atlas (download local depois) |
| `scvi-tools@^1.2` | Modelos probabilísticos (opcional, requer GPU) |

### 9.4. Bulk RNA-seq

| Pacote | Papel |
|---|---|
| `pydeseq2@^0.4` | DESeq2 em Python (sem dependência de R) |
| `gseapy@^1.1` | GSEA, ssGSEA, enrichr local |
| `decoupler@^1.7` | Atividade de TFs e pathways |

### 9.5. Microbioma

| Pacote | Papel |
|---|---|
| `scikit-bio@^0.6` | Diversidades alfa/beta, UniFrac |
| `qiime2` | Pipeline completo (opcional, via container) |

### 9.6. Anotação biológica

| Pacote | Papel |
|---|---|
| `pybiomart@^0.2` | Ensembl BioMart |
| `gprofiler-official@^1.0` | Enrichment functional |
| `pyensembl@^2.3` | Ensembl com cache local |

### 9.7. Visualização biológica server-side

| Pacote | Papel |
|---|---|
| `matplotlib@^3.9` + `seaborn@^0.13` | Plots para PDF |
| `plotnine@^0.14` | Gramática `ggplot2` em Python |
| `umap-learn@^0.5` | Embeddings 2D |

---

## 10. Pipelines e workflows reproduzíveis

### 10.1. Orquestrador: **Snakemake 8.x**

**Por que Snakemake e não Nextflow:** Python-native (alinhado com a stack), curva menor para estudantes, suporte nativo a Conda, Containers, profiles HPC.

| Pacote | Papel |
|---|---|
| `snakemake@^8.25` | Orquestrador |
| `snakemake-wrapper-utils` | Wrappers prontos |
| `snakedeploy` | Distribuir pipelines |

**Padrão:** `pipelines/snakemake/<nome>/Snakefile` + `config.yaml` + `envs/*.yaml` (Conda).

### 10.2. Notebooks programáticos

| Pacote | Papel |
|---|---|
| `nbformat@^5.10` | Geração programática `.ipynb` |
| `jupytext@^1.16` | Sync `.py` ↔ `.ipynb` (versionar como `.py`) |
| `papermill@^2.6` | Execução parametrizada |
| `nbqa` | Lint/format dentro de notebooks |

**Fluxo:** dataset id + tipo de análise → template Jinja2 → `nbformat` → `.ipynb` em `~/.local/share/metaomix/notebooks/`.

### 10.3. Containerização científica

- **Docker** para todo deploy local.
- **Apptainer** (ex-Singularity) quando o usuário rodar em HPC institucional. Suporte built-in no Snakemake.

---

## 11. Fontes de dados externas (APIs científicas públicas)

Estas são as **únicas chamadas externas** feitas em modo default. Todas para serviços públicos, todas gratuitas, todas com fallback gracioso.

| Fonte | Endpoint | Cliente | Limite sem chave | Chave opcional |
|---|---|---|---|---|
| **NCBI Entrez** (GEO + PubMed) | `https://eutils.ncbi.nlm.nih.gov/...` | `Bio.Entrez` | 3 req/s | API key NCBI eleva para 10 req/s (BYOK em Settings) |
| **iCite** (NIH) | `https://icite.od.nih.gov/api/pubs` | `httpx` | sem chave, ~5 req/s | — |
| **Europe PMC** | `https://www.ebi.ac.uk/europepmc/...` | `httpx` | livre | — |
| **SRA** | via Entrez + `pysradb` | — | — | mesma chave NCBI |
| **BioProject** | via Entrez | — | — | mesma chave NCBI |
| **Zenodo** | `https://zenodo.org/api/` | `httpx` | livre | token opcional para uploads |
| **Figshare** | `https://api.figshare.com/v2/` | `httpx` | livre | — |
| **ENA** | `https://www.ebi.ac.uk/ena/...` | `httpx` | livre | — |
| **HCA Data Portal** | `https://service.azul.data.humancellatlas.org/...` | `httpx` | livre | — |
| **Expression Atlas** | `https://www.ebi.ac.uk/gxa/...` | `httpx` | livre | — |
| **Open Targets** | GraphQL `https://api.platform.opentargets.org/...` | `httpx` | livre | — |
| **Reactome** | ContentService REST | `httpx` | livre | — |
| **UniProt** | REST | `httpx` | livre | — |

### Padrões obrigatórios para todo cliente externo

- Rate limit honrado com `tenacity` + jitter exponencial.
- Cache em Redis local (TTL 24h para metadados, 7 dias para citações iCite, 30 dias para ontologias).
- User-Agent: `BioGoldmine/<version> (+https://biogoldmine.org)`.
- Logs estruturados: `source`, `endpoint`, `latency_ms`, `status`.
- Backoff em 429/503; circuit breaker após N falhas (`pybreaker`).
- **Modo offline:** se sem internet, usa apenas dados já em cache. Erros graciosos em vez de crashes.

---

## 12. BYOK — gestão local de chaves de terceiros

A página **Settings** é o único lugar onde o usuário interage com BYOK. Esta seção define como o stack implementa segurança, descoberta e fallback.

### 12.1. Domínios BYOK suportados

| Domínio | Provedores suportados | Default sem chave |
|---|---|---|
| **AI / LLM** | Anthropic, OpenAI, Groq, Mistral, Gemini, Bedrock, Azure OpenAI, Cohere, DeepInfra, Fireworks, Together AI, OpenAI-compatible custom URL | Ollama local |
| **AI / Embeddings** | OpenAI, Voyage AI, Cohere, Mistral | sentence-transformers local |
| **Storage** | AWS S3, Cloudflare R2, Backblaze B2, Azure Blob, GCS, custom S3 endpoint | MinIO local |
| **Email transacional (alertas)** | SMTP genérico, Resend, AWS SES, SendGrid, Postmark | desativado |
| **Notificações push** | Pushover, ntfy, webhook (Slack/Discord) | desativado |
| **Rate-limit booster** | NCBI API key, UMLS UTS API key | rate menor sem chave |
| **Erro tracking** | Sentry self-hosted, GlitchTip self-hosted, Sentry SaaS | logs locais apenas |
| **Métricas** | Prometheus pushgateway, Grafana Cloud (opcional) | Prometheus + Grafana locais |

### 12.2. Armazenamento criptografado das chaves

**Tabela:** `user_secrets` no Postgres local, com colunas:

```sql
CREATE TABLE user_secrets (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  domain      TEXT NOT NULL,            -- 'ai.anthropic', 'storage.s3', ...
  label       TEXT NOT NULL,            -- 'My Anthropic key'
  ciphertext  BYTEA NOT NULL,           -- AES-GCM
  nonce       BYTEA NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now(),
  rotated_at  TIMESTAMPTZ
);
```

**Esquema de criptografia:**

1. **Master key** derivada de uma das duas fontes:
   - **OS keychain** (preferencial) via `keyring@^25` — Secret Service (Linux), Keychain (macOS), DPAPI (Windows).
   - **Master password** definida pelo usuário no primeiro boot, derivada via Argon2id (`argon2-cffi`), salt em `~/.config/metaomix/salt`.
2. **Per-secret encryption** com AES-GCM 256 (`cryptography.hazmat.primitives.aead.AESGCM`).
3. Nonces únicos por secret. Master key nunca persistida em plaintext.
4. Na inicialização, backend pede ao keyring (ou abre prompt master password) para derivar a chave em memória; chaves descriptografadas vivem **apenas em memória do processo**.

**Pacotes:**

| Pacote | Papel |
|---|---|
| `cryptography@^44` | AES-GCM, primitivos |
| `keyring@^25` | OS keychain integration |
| `argon2-cffi@^23` | Derivação de chave a partir de master password |

**Endpoints da API:**

```text
GET    /api/v1/settings/providers           # lista provedores e estado (configurado/não)
GET    /api/v1/settings/providers/{domain}  # detalhes de um domínio (sem expor chave)
PUT    /api/v1/settings/providers/{domain}  # cola/atualiza chave (criptografa)
POST   /api/v1/settings/providers/{domain}/test  # valida credencial
DELETE /api/v1/settings/providers/{domain}  # remove
```

A chave em si **nunca volta** para o frontend depois de salva — apenas booleano `configured: true`.

### 12.3. Política de seleção e fallback

```text
Tarefa "summarize"
  └─ Settings.ai.summarize.provider = "anthropic"  (BYOK)
       ├─ Tenta Anthropic
       ├─ Se 401/403/429/network-error → log + fallback para Ollama local
       └─ Notifica usuário no card do dataset: "Generated with Ollama (fallback)"

Tarefa "embed"
  └─ Settings.ai.embed.provider = "local-pubmedbert"  (default)
       └─ Roda sentence-transformers in-process. Sem fallback necessário.
```

**Indicador de origem:** todo conteúdo gerado por IA carrega metadado `provider` e `model` no banco. UI mostra badge ("via Ollama qwen2.5:7b" ou "via Anthropic claude-haiku-4-5"). Auditável.

### 12.4. Princípios de privacidade BYOK

- **Sem call-home.** O backend nunca envia chaves nem prompts para servidores do projeto.
- **Sem telemetria de uso.** Não rastreamos quais provedores o usuário escolheu.
- **Modo offline detectável.** Settings mostra status de rede; se offline, provedores cloud ficam visualmente desabilitados.
- **Export/import.** O usuário pode exportar configuração (sem chaves) e re-importar em outra máquina. Chaves precisam ser re-coladas (segurança).

---

## 13. Distribuição: Docker Compose hoje, Tauri amanhã

### 13.1. Docker Compose (modo canônico atual)

**Pré-requisito único:** Docker + Docker Compose v2 (qualquer Linux/macOS/Windows com WSL2).

```bash
git clone https://github.com/<org>/metaomix.git
cd metaomix
cp .env.example .env       # opcional — sem nada, ele já roda
docker compose up -d
xdg-open http://localhost:3000
```

**docker-compose.yml** define os serviços essenciais:

```yaml
services:
  postgres:    # pgvector/pgvector:pg16 — porta 127.0.0.1:5432
  redis:       # redis:7-alpine          — porta 127.0.0.1:6379
  minio:       # minio/minio:latest      — portas 127.0.0.1:9000/9001
  ollama:      # ollama/ollama:latest    — porta 127.0.0.1:11434
  api:         # build local             — porta 127.0.0.1:8000
  worker:      # build local (mesma imagem da api, comando diferente)
  beat:        # build local
  flower:      # mher/flower:2           — porta 127.0.0.1:5555
  web:         # build local             — porta 127.0.0.1:3000
```

**Overrides:**
- `docker-compose.gpu.yml` — Ollama com `runtime: nvidia`.
- `docker-compose.dev.yml` — bind-mounts `apps/web` e `apps/api` para hot-reload.
- `docker-compose.minimal.yml` — sem MinIO, usa filesystem local.

Todas as portas em `127.0.0.1` por default — **nunca exposto à rede**.

### 13.2. Tauri desktop bundle (modo futuro v0.5+)

Para usuários não-técnicos. Empacota Next.js em uma WebView nativa, embute Python via `pyoxidizer` ou subprocess sidecar.

| Pacote | Papel |
|---|---|
| `@tauri-apps/cli` | Build de binários nativos (Linux .deb/.AppImage, macOS .dmg, Windows .msi) |
| `tauri-plugin-shell` | Spawn do backend Python como sidecar |
| `tauri-plugin-store` | Persistência de config local |

**Postgres em Tauri:** trocar por PostgreSQL embedded (`embedded-postgres-binaries`) ou SQLite + `sqlite-vec`. Decisão diferida para v0.5.

**Não é prioridade do MVP.** O fluxo Docker Compose cobre 95% dos pesquisadores.

### 13.3. CLI standalone (modo desenvolvedor)

```bash
uv tool install metaomix-cli
metaomix-cli ingest geo --term "alzheimer disease" --max 100
metaomix-cli score --all
metaomix-cli serve   # sobe API + worker em background, abre browser
```

`metaomix-cli serve` exige Postgres+Redis+MinIO já rodando (via Compose ou serviços do sistema).

---

## 14. Observabilidade local (zero telemetria externa)

**Por padrão, nada sai da máquina.** O stack inclui um sub-stack de observabilidade local em `docker-compose.observability.yml` (opcional, perfil `monitoring`).

| Componente | Imagem | Porta local | Papel |
|---|---|---|---|
| Prometheus | `prom/prometheus` | 9090 | Métricas |
| Grafana | `grafana/grafana-oss` | 3001 | Dashboards |
| Loki | `grafana/loki` | 3100 | Logs |
| Tempo | `grafana/tempo` | 3200 | Traces |
| Promtail | `grafana/promtail` | — | Coleta logs dos containers |
| OpenTelemetry Collector | `otel/opentelemetry-collector-contrib` | 4317/4318 | Recebe traces da API |

**Nenhum desses dados sai da máquina.** Dashboards prontos: latência da API, taxa de ingestão GEO, profundidade da fila Celery, hits/misses do cache Redis, RAM do Ollama.

**BYOK opcional para tracking remoto:** Sentry, GlitchTip self-hosted, Datadog, Honeycomb — só ativados via Settings.

---

## 15. Tooling de desenvolvimento

### 15.1. Python

| Ferramenta | Papel | Substitui |
|---|---|---|
| `uv` | Pacotes + venv + Python | pip, poetry, pyenv |
| `ruff@^0.8` | Lint + format | black, flake8, isort, pyupgrade, pylint |
| `mypy@^1.13` | Type check | pyright (alternativa) |
| `pytest@^8` | Testes | unittest |
| `pytest-asyncio` | Testes async | — |
| `pytest-cov` | Cobertura | — |
| `pre-commit@^4` | Git hooks | husky |

`pyproject.toml` é a única fonte de configuração para Python.

### 15.2. TypeScript / Node

| Ferramenta | Papel | Substitui |
|---|---|---|
| `pnpm` | Pacotes + workspaces | npm, yarn |
| `biome@^1.9` | Lint + format | eslint + prettier |
| `typescript@^5.6` | Type check | — |
| `vitest@^2` | Unit tests | jest |
| `playwright@^1.49` | E2E | cypress |
| `lefthook` | Git hooks (cross-runtime) | husky |

### 15.3. Editor

VS Code com extensões: Python (Pylance), Ruff, ESLint/Biome, Tailwind CSS IntelliSense, GitLens. `.vscode/settings.json` versionado.

### 15.4. Documentação

| Ferramenta | Papel |
|---|---|
| **Docusaurus** ou **Astro Starlight** | Site de docs self-hosted |
| `sphinx` + `autoapi` | Reference API Python |
| `typedoc` | Reference TS |
| **ADRs** | `docs/adr/NNNN-titulo.md` (formato Michael Nygard) |

> Mintlify rejeitado como default por exigir hospedagem fechada — adversa ao princípio local-first. Pode ser oferecido como alternativa para mantenedores que queiram um site público.

---

## 16. Qualidade, testes e CI/CD

### 16.1. Estratégia de testes

| Camada | Tipo | Ferramenta |
|---|---|---|
| Backend lógica pura | Unit + property-based | `pytest` + `hypothesis` |
| Backend integração | Integration | `pytest` + `testcontainers` (Postgres real) |
| Backend HTTP | Contract | `httpx.AsyncClient` |
| Backend carga | Load | `locust` |
| Frontend componentes | Unit | `vitest` + `@testing-library/react` |
| Frontend visual | Visual regression | Storybook + chromatic (opcional) |
| Frontend E2E | E2E | `playwright` |
| Pipeline científico | Reprodutibilidade | `snakemake --report`, hashes de outputs |
| BYOK / providers | Mock + contract | mocks de `httpx` para cada provedor |

**Cobertura mínima:** 80% backend, 60% frontend.

### 16.2. CI/CD (GitHub Actions)

`.github/workflows/`:

```text
ci.yml                # lint + types + tests (PRs)
release.yml           # build de imagens Docker + assets de release (tags)
docs.yml              # build e publica site de docs (gh-pages)
security.yml          # trivy + gitleaks + semgrep weekly
ingest-cron.yml       # workflow_dispatch para ingestão sob demanda
```

**Sem deploy automático** para qualquer cloud — o release publica imagens + binários. O usuário decide onde rodar.

**Pinning:** todas as actions com SHA. Renovate cuida das atualizações.

### 16.3. Pré-commit

`.pre-commit-config.yaml`:
- `ruff`, `mypy`, `biome`, `gitleaks`, `commitizen`, `taplo`, `prettier --check`.

### 16.4. Versionamento

- **SemVer** estrito.
- **Changesets** para CHANGELOG no monorepo.
- Releases automatizados via GitHub Releases.

---

## 17. Segurança e biossegurança

### 17.1. Segurança de software

| Camada | Ferramenta |
|---|---|
| Secrets em código | `gitleaks` (pre-commit + CI) |
| Vulns em deps | `dependabot` + `osv-scanner` |
| SAST | `semgrep` + `bandit` (Python) |
| Container scan | `trivy` |
| Supply chain | SBOMs com `syft` + assinaturas com `cosign` |
| Runtime API local | bind a `127.0.0.1` por default; HTTPS via Caddy só em deploy multi-usuário |
| Cookies (modo auth) | `Secure`, `HttpOnly`, `SameSite=Strict` |
| Rate limit | `slowapi` interno |
| BYOK secrets | AES-GCM + keyring/Argon2id (ver §12) |

### 17.2. Biossegurança (responsabilidade central)

**Filtros aplicados independente do provedor (Ollama OU cloud):**

1. **Filtros estáticos (ingestão)**
   - Allowlist de tipos de dado (RNA-seq, scRNA-seq, microbioma, proteômica, etc.).
   - Blocklist de termos gatilho (ex.: `gain-of-function`, `enhanced transmissibility`, `human germline`).
   - Datasets em blocklist são **excluídos** do índice e registrados em `excluded_datasets` com motivo.

2. **System prompt obrigatório**
   - *"Você é um assistente de descoberta de datasets. Nunca forneça protocolos experimentais, instruções de síntese, otimização de patógenos ou aplicações clínicas."*
   - Aplicado uniformemente a Ollama, Anthropic, OpenAI, etc.

3. **Pós-processamento**
   - Classificador local (modelo pequeno de moderação) sobre saídas de relatório.
   - Disclaimer obrigatório anexado a todo relatório (texto fixo de §22 do projeto).

4. **Auditoria humana**
   - Issues marcadas `safety-review`.
   - `SECURITY.md` + `docs/safety.md` com escopo claro.

### 17.3. Privacidade

- Sem PII de pacientes — datasets públicos vêm desidentificados; reforço com filtro de campos `patient_name`, `mrn`, `address`.
- Logs de query do usuário **ficam locais**; export é manual.
- **Sem call-home, sem analytics, sem crash reports remotos por padrão.**

---

## 18. Documentação e governança open source

### 18.1. Licença

**Apache-2.0** — escolhida pela cláusula de patente (proteção em biotech) e compatibilidade ampla.

### 18.2. Arquivos de governança

| Arquivo | Conteúdo |
|---|---|
| `LICENSE` | Apache-2.0 íntegra |
| `README.md` | Hero, screenshots, instalação local em 3 comandos |
| `CONTRIBUTING.md` | Setup, fluxo PR, conventional commits |
| `CODE_OF_CONDUCT.md` | Contributor Covenant 2.1 |
| `SECURITY.md` | Disclosure: 90 dias, contato GPG |
| `GOVERNANCE.md` | Maintainers, decision flow |
| `MAINTAINERS.md` | Lista atual, áreas de ownership |
| `.github/ISSUE_TEMPLATE/` | bug, feature, dataset-request, safety-concern |
| `.github/PULL_REQUEST_TEMPLATE.md` | Checklist obrigatório |

### 18.3. Comunidade

- **GitHub Discussions** ativado.
- Labels: `good first issue`, `help wanted`, `bioinformatics`, `frontend`, `backend`, `scoring`, `data-ingestion`, `byok`, `safety`, `documentation`, `bug`, `feature`.
- All Contributors bot.
- Discord/Matrix apenas após v0.2.

---

## 19. Pinning, lockfiles e reprodutibilidade

| Camada | Estratégia |
|---|---|
| Python deps | `uv.lock` (universal cross-platform) versionado. |
| Node deps | `pnpm-lock.yaml` versionado. `packageManager` em `package.json`. |
| Versões de runtime | `.mise.toml` versionado. |
| Imagens Docker | Pin por digest no Dockerfile e no `docker-compose.yml`. |
| GitHub Actions | Pin por SHA (Renovate atualiza). |
| Modelos HuggingFace | `revision=<commit-sha>` no `from_pretrained`. |
| Modelos Ollama | Pin por digest (`ollama pull qwen2.5:7b@sha256:...`). |
| Datasets para testes | Hash com DVC ou git-lfs. |
| Notebooks | `papermill` com seeds explícitos (`numpy.random.seed`, `random.seed`, `torch.manual_seed`). |

---

## 20. Quickstart

```bash
# 1. Pré-requisitos: Docker + Docker Compose v2.
#    Tudo o mais sobe em containers.

# 2. Clone
git clone https://github.com/<org>/metaomix.git
cd metaomix

# 3. (Opcional) Editar .env — totalmente opcional, ele já roda sem nada.
cp .env.example .env

# 4. Subir o stack inteiro (Postgres, Redis, MinIO, Ollama, API, worker, web)
docker compose up -d

# 5. (Primeira vez) baixar um modelo Ollama via UI em Settings → Models,
#    OU via CLI:
docker compose exec ollama ollama pull qwen2.5:7b

# 6. Abrir
xdg-open http://localhost:3000     # Linux
# open http://localhost:3000       # macOS

# 7. (Opcional) Em Settings → AI Providers, colar chaves Anthropic/OpenAI/etc.
#    para usar provedores cloud em vez do Ollama local.

# 8. CLI para tarefas avançadas:
docker compose exec api metaomix-cli ingest geo --term "alzheimer" --max 100
docker compose exec api metaomix-cli score --all
docker compose exec api metaomix-cli embed --all
```

**Tempo estimado primeiro boot:** 5–10 min (download de imagens + modelo Ollama mínimo).
**Espaço em disco:** ~6 GB sem modelo grande, ~14 GB com `qwen2.5:7b`.
**RAM mínima:** 8 GB. **Recomendada:** 16 GB.

---

## 21. Matriz de decisão

| Escolha | Rejeitado | Motivo |
|---|---|---|
| **Docker Compose** como deploy canônico | Vercel/Fly.io/Neon/SaaS | Local-first absoluto: nada de cloud obrigatória. |
| **Ollama** como provedor LLM default | Anthropic/OpenAI obrigatórios | App tem que funcionar sem chave. Cloud é BYOK opt-in. |
| **MinIO** local | S3 obrigatório | Object storage local sem dependência de cloud. |
| **Postgres + pgvector** local | Pinecone/Qdrant cloud | Single source of truth, sem call-home. |
| **sentence-transformers local** | OpenAI embeddings | Embeddings sem chave nem internet. |
| **scispacy local** | API de NER paga | NER e ontologias rodam offline. |
| **OpenTelemetry → Grafana stack local** | Sentry/Datadog obrigatórios | Zero telemetria externa por default. |
| **Auth desativada por default** | Forçar login | Single-user local é o caso comum. |
| **Sem instalador GUI no MVP** | Tauri logo no v1 | Foco em fundação técnica; Tauri vem em v0.5. |
| **Next.js 15** | Remix/SvelteKit | Maior ecossistema, App Router maduro. |
| **Tailwind v4 + shadcn/ui** | MUI/Chakra/Mantine | Performance, customização total, código próprio. |
| **TanStack Query+Table** | Redux Toolkit, Apollo | Server-state-only, tree-shakable. |
| **Zustand + nuqs** | Redux | Simples + URL-state shareável. |
| **FastAPI** | Django REST/Flask | Async, OpenAPI, Pydantic v2 nativo. |
| **SQLAlchemy 2 async** | Tortoise/Django ORM | Maturidade + Postgres avançado. |
| **Celery + Redis** | RQ/ARQ/Procrastinate | Mais provado para ingestão pesada. Redis é local. |
| **Snakemake** | Nextflow/Airflow/Prefect | Python-native; Airflow/Prefect overkill. |
| **uv** | poetry/pdm/pip-tools | 10–100× mais rápido. |
| **ruff** | black+isort+flake8+pylint | Tudo num só binário Rust. |
| **Biome** | eslint+prettier | Único binário Rust, configuração simples. |
| **Apache-2.0** | MIT/GPL/AGPL | Cláusula de patente em biotech. |
| **PubMedBERT** | OpenAI embeddings | Domínio biomédico, modelo aberto, local. |
| **Docusaurus/Starlight** | Mintlify | Self-hosted, alinhado ao princípio local-first. |
| **mise** | asdf, nvm + pyenv | Binário único multi-runtime. |

---

## 22. Roadmap de adoção do stack por sessão

| Sessão | Stack a integrar |
|---|---|
| **1 — Fundação** | Monorepo (pnpm + Turbo + uv), `docker-compose.yml` com Postgres+Redis+MinIO, FastAPI esqueleto, Next.js esqueleto, Alembic, mise, pre-commit, GitHub Actions CI básico. |
| **2 — Coleta** | Biopython (Entrez), httpx + tenacity, Celery worker, fila `ingestion`, modelos SQLAlchemy `Dataset`/`Sample`/`Paper`, normalização (spaCy básico), cache Redis local. |
| **3 — Scoring** | `services/scoring`, fórmula v1, testes com `hypothesis`, CLI Typer, explicabilidade textual gerada por template (sem LLM ainda). |
| **4 — Interface** | shadcn/ui, TanStack Query+Table, nuqs, página `/search`, página `/dataset/[id]`, Recharts. |
| **5 — PubMed + Underexploration** | iCite client, linkagem dataset↔paper, Celery Beat noturno. |
| **6 — IA local** | sentence-transformers + PubMedBERT em-process; Ollama no Compose; pgvector HNSW; busca semântica; sumarização local com Ollama; `instructor` para outputs estruturados. |
| **7 — BYOK** | Página `/settings/providers`; criptografia AES-GCM + keyring; abstração `Provider`; clientes Anthropic/OpenAI/Groq/Mistral/Gemini/Bedrock/Azure; testes de fallback. |
| **8 — Exportação + relatórios** | `react-pdf`, geração de notebooks via `nbformat`, endpoints export CSV/JSON/MD, disclaimer biossegurança. |
| **9 — Observabilidade local** | Stack Grafana+Loki+Tempo+Prometheus opcional via `docker-compose.observability.yml`, dashboards prontos. |
| **10 — Lançamento v0.1** | Docs Docusaurus, Storybook, Playwright E2E, badges README, screenshots, vídeo demo curto, README com 3-comando-quickstart. |

**Sessões posteriores (v0.5+):** wrapper Tauri para distribuição binária, integração HCA / Open Targets / Reactome, Reproducibility Checker, Microbiome Opportunity Map.

---

## 23. Apêndice A — deploy multi-usuário opcional (self-hosted)

Esta seção existe **apenas** para quem queira hospedar uma instância pública/lab compartilhada do BioGoldmine. Não é o caminho default e não é necessária para nenhum usuário individual.

### Arquitetura sugerida

| Camada | Tecnologia |
|---|---|
| Reverse proxy + TLS | Caddy 2 (auto Let's Encrypt) ou Traefik |
| Frontend | Mesmo container Next.js (`output: 'standalone'`) atrás do proxy |
| Backend + Workers | Mesmo container, escalado horizontalmente |
| Postgres | Postgres self-hosted com pgvector + backup automatizado (pgBackRest) |
| Redis | Redis self-hosted com persistência AOF |
| Object storage | MinIO em cluster ou S3-compatível externo |
| Auth | NextAuth/Auth.js v5 + provedor OAuth (Google/GitHub/ORCID) |
| Observabilidade | Mesmo stack Grafana, mas exposto a operadores |
| Backup | Restic ou Borg para volumes |
| IaC (opcional) | Terraform + Ansible |
| Container orchestration (escala maior) | Docker Swarm para casos médios; Kubernetes apenas se realmente necessário |

**Restrição importante:** mesmo em deploy compartilhado, **a chave BYOK do usuário continua sendo do usuário**, criptografada por chave derivada da sessão dele. O operador da instância **não consegue ler chaves de terceiros**.

---

## Compromissos canônicos

- **Nada quebra sem internet.** O app abre, busca em cache local, sumariza com Ollama, gera relatório, exporta. Zero dependência de SaaS para funcionalidades-core.
- **Zero call-home.** Nenhuma requisição é feita pelo app além das APIs científicas públicas declaradas em §11. Nem analytics, nem error tracking, nem update check, nem nada — a menos que o usuário ative explicitamente em Settings.
- **BYOK é cidadão de primeira classe.** Cada provedor cloud tem driver próprio, testes de contrato, documentação, e fallback automático para o equivalente local.
- **Não trocar de stack sem ADR.** Toda mudança aqui descrita exige um ADR em `docs/adr/`.
- **Não introduzir dependência externa obrigatória sem RFC pública.** Qualquer PR que torne uma chamada externa não-opcional é rejeitado.
- **Não relaxar biossegurança em provedor algum.** Filtros de §17.2 valem igualmente para Ollama, Anthropic, OpenAI, Bedrock, qualquer um.

---

> **STACK.md é vinculante.** Qualquer divergência entre código e este documento é considerada bug, com correção prioritária pelo desenvolvedor responsável ou ADR formal alterando a decisão.
> **Local-first é princípio fundacional, não preferência.** Mudanças que comprometam esse princípio precisam de aprovação majoritária dos maintainers.
