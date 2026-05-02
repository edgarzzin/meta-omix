# Third-party notices

Meta Omix is distributed under the [Apache License 2.0](./LICENSE). It depends on, links to, or runs alongside a number of upstream open-source components. This file documents those components and their respective licenses.

The full machine-readable license inventory can be regenerated at any time with:

```bash
# Python
( cd apps/api && uv run pip install pip-licenses && \
  uv run pip-licenses --format=markdown --with-urls --with-license-file \
  > ../../.session-notes/python-licenses.md )

# Node (each workspace)
pnpm --filter @metaomix/web licenses list --json > .session-notes/node-licenses-web.json
pnpm --filter @metaomix/docs licenses list --json > .session-notes/node-licenses-docs.json
```

The version pinned at the time of this snapshot is the one referenced in `apps/api/pyproject.toml` and `apps/web/package.json`. Newer versions may carry different license terms; check the upstream project before redistributing.

---

## Backend (Python — `apps/api/`)

### MIT-licensed components

| Component | License | Upstream |
|---|---|---|
| FastAPI | MIT | https://github.com/fastapi/fastapi |
| Pydantic | MIT | https://github.com/pydantic/pydantic |
| pydantic-settings | MIT | https://github.com/pydantic/pydantic-settings |
| SQLAlchemy | MIT | https://github.com/sqlalchemy/sqlalchemy |
| Alembic | MIT | https://github.com/sqlalchemy/alembic |
| asyncpg | Apache-2.0 / MIT | https://github.com/MagicStack/asyncpg |
| Anthropic Python SDK | MIT | https://github.com/anthropics/anthropic-sdk-python |
| Instructor | MIT | https://github.com/jxnl/instructor |
| structlog | Apache-2.0 / MIT | https://github.com/hynek/structlog |
| typer | MIT | https://github.com/tiangolo/typer |
| Rich | MIT | https://github.com/Textualize/rich |
| Tenacity | Apache-2.0 | https://github.com/jd/tenacity |
| pybreaker | BSD-3-Clause | https://github.com/danielfm/pybreaker |
| python-slugify | MIT | https://github.com/un33k/python-slugify |
| python-multipart | Apache-2.0 | https://github.com/Kludex/python-multipart |
| pgvector (Python client) | PostgreSQL | https://github.com/pgvector/pgvector-python |
| MinIO Python SDK | Apache-2.0 | https://github.com/minio/minio-py |
| boto3 / botocore | Apache-2.0 | https://github.com/boto/boto3 |
| DuckDB Python | MIT | https://github.com/duckdb/duckdb |
| Snakemake | MIT | https://github.com/snakemake/snakemake |

### BSD-3-Clause-licensed components

| Component | License | Upstream |
|---|---|---|
| HTTPX | BSD-3-Clause | https://github.com/encode/httpx |
| Celery | BSD-3-Clause | https://github.com/celery/celery |
| Biopython | BSD-3-like (Biopython license) | https://github.com/biopython/biopython |
| GEOparse | BSD-3-Clause | https://github.com/guma44/GEOparse |
| pandas | BSD-3-Clause | https://github.com/pandas-dev/pandas |
| numpy | BSD-3-Clause | https://github.com/numpy/numpy |
| scipy | BSD-3-Clause | https://github.com/scipy/scipy |
| scikit-learn | BSD-3-Clause | https://github.com/scikit-learn/scikit-learn |
| scanpy | BSD-3-Clause | https://github.com/scverse/scanpy |
| AnnData | BSD-3-Clause | https://github.com/scverse/anndata |
| pydeseq2 | MIT | https://github.com/owkin/PyDESeq2 |

### Apache-2.0-licensed components

| Component | License | Upstream |
|---|---|---|
| OpenAI Python SDK | Apache-2.0 | https://github.com/openai/openai-python |
| cryptography | Apache-2.0 / BSD-3-Clause | https://github.com/pyca/cryptography |
| scispacy | Apache-2.0 | https://github.com/allenai/scispacy |
| OpenTelemetry Python | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-python |
| Prometheus client (Python) | Apache-2.0 | https://github.com/prometheus/client_python |

### Other-permissive components

| Component | License | Upstream |
|---|---|---|
| argon2-cffi | MIT | https://github.com/hynek/argon2-cffi |
| keyring | MIT | https://github.com/jaraco/keyring |
| python-jose | MIT | https://github.com/mpdavis/python-jose |
| orjson | Apache-2.0 / MIT | https://github.com/ijl/orjson |
| Hypothesis | **MPL-2.0** | https://github.com/HypothesisWorks/hypothesis |

> Hypothesis is the only file-level copyleft library used by the backend; it
> is a **dev dependency** (test-only) and does not enter the production image.
> No source files of Meta Omix incorporate Hypothesis source code, so the
> file-level copyleft scope is not triggered.

### Tooling (dev only — not redistributed)

| Tool | License | Upstream |
|---|---|---|
| Ruff | MIT | https://github.com/astral-sh/ruff |
| Mypy | MIT | https://github.com/python/mypy |
| pytest | MIT | https://github.com/pytest-dev/pytest |
| respx | BSD-3-Clause | https://github.com/lundberg/respx |
| factory-boy | MIT | https://github.com/FactoryBoy/factory_boy |
| Faker | MIT | https://github.com/joke2k/faker |
| testcontainers-python | Apache-2.0 | https://github.com/testcontainers/testcontainers-python |
| freezegun | Apache-2.0 | https://github.com/spulec/freezegun |
| uv | Apache-2.0 / MIT | https://github.com/astral-sh/uv |

---

## Frontend (TypeScript — `apps/web/`, `apps/docs/`)

### React + Next.js core

| Component | License | Upstream |
|---|---|---|
| React | MIT | https://github.com/facebook/react |
| Next.js | MIT | https://github.com/vercel/next.js |
| `@next/bundle-analyzer` | MIT | https://github.com/vercel/next.js |
| TypeScript | Apache-2.0 | https://github.com/microsoft/TypeScript |

### State / data / forms

| Component | License | Upstream |
|---|---|---|
| TanStack Query | MIT | https://github.com/TanStack/query |
| TanStack Table | MIT | https://github.com/TanStack/table |
| TanStack Virtual | MIT | https://github.com/TanStack/virtual |
| Zustand | MIT | https://github.com/pmndrs/zustand |
| nuqs | MIT | https://github.com/47ng/nuqs |
| react-hook-form | MIT | https://github.com/react-hook-form/react-hook-form |
| `@hookform/resolvers` | MIT | https://github.com/react-hook-form/resolvers |
| Zod | MIT | https://github.com/colinhacks/zod |

### UI primitives

| Component | License | Upstream |
|---|---|---|
| Radix UI primitives (`@radix-ui/*`) | MIT | https://github.com/radix-ui/primitives |
| cmdk | MIT | https://github.com/pacocoursey/cmdk |
| Framer Motion | MIT | https://github.com/framer/motion |
| Tailwind CSS | MIT | https://github.com/tailwindlabs/tailwindcss |
| `tailwind-merge` | MIT | https://github.com/dcastil/tailwind-merge |
| `tailwindcss-animate` | MIT | https://github.com/jamiebuilds/tailwindcss-animate |
| `class-variance-authority` | Apache-2.0 | https://github.com/joe-bell/cva |
| `clsx` | MIT | https://github.com/lukeed/clsx |
| lucide-react | ISC | https://github.com/lucide-icons/lucide |
| `next-themes` | MIT | https://github.com/pacocoursey/next-themes |
| Sonner | MIT | https://github.com/emilkowalski/sonner |

### Visualisation

| Component | License | Upstream |
|---|---|---|
| Recharts | MIT | https://github.com/recharts/recharts |
| reactflow | MIT | https://github.com/xyflow/xyflow |
| Plotly.js | MIT | https://github.com/plotly/plotly.js |
| react-plotly.js | MIT | https://github.com/plotly/react-plotly.js |
| `@react-pdf/renderer` | MIT | https://github.com/diegomura/react-pdf |
| `@monaco-editor/react` | MIT | https://github.com/suren-atoyan/monaco-react |

### Drag and drop

| Component | License | Upstream |
|---|---|---|
| `@dnd-kit/core` | MIT | https://github.com/clauderic/dnd-kit |
| `@dnd-kit/sortable` | MIT | https://github.com/clauderic/dnd-kit |
| `@dnd-kit/utilities` | MIT | https://github.com/clauderic/dnd-kit |

### Markdown / docs

| Component | License | Upstream |
|---|---|---|
| react-markdown | MIT | https://github.com/remarkjs/react-markdown |
| remark-gfm | MIT | https://github.com/remarkjs/remark-gfm |
| remark-math | MIT | https://github.com/remarkjs/remark-math |
| rehype-katex | MIT | https://github.com/remarkjs/remark-math |
| rehype-highlight | MIT | https://github.com/rehypejs/rehype-highlight |
| Docusaurus | MIT | https://github.com/facebook/docusaurus |

### Tooling (dev only — not redistributed)

| Tool | License | Upstream |
|---|---|---|
| Biome | MIT / Apache-2.0 | https://github.com/biomejs/biome |
| Vitest | MIT | https://github.com/vitest-dev/vitest |
| Playwright | Apache-2.0 | https://github.com/microsoft/playwright |
| `@axe-core/playwright` | MPL-2.0 | https://github.com/dequelabs/axe-core |
| axe-playwright | MIT | https://github.com/abhinaba-ghosh/axe-playwright |
| Storybook | MIT | https://github.com/storybookjs/storybook |
| `@testing-library/react` | MIT | https://github.com/testing-library/react-testing-library |
| Lighthouse | Apache-2.0 | https://github.com/GoogleChrome/lighthouse |
| openapi-typescript | MIT | https://github.com/openapi-ts/openapi-typescript |
| Turborepo | MPL-2.0 | https://github.com/vercel/turborepo |
| pnpm | MIT | https://github.com/pnpm/pnpm |
| Lefthook | MIT | https://github.com/evilmartians/lefthook |

> Turborepo and `@axe-core/playwright` ship under MPL-2.0 (file-level
> copyleft). Both are **dev-only** tooling — they do not enter the runtime
> image and Meta Omix source files do not incorporate their source code.

---

## Infrastructure consumed as a service

These projects are run **alongside** Meta Omix, not bundled into the artefact. Their licenses govern your operation of the service, not the redistribution of Meta Omix source code.

| Service | License | Upstream |
|---|---|---|
| PostgreSQL | PostgreSQL License | https://www.postgresql.org/about/licence/ |
| pgvector (server extension) | PostgreSQL License | https://github.com/pgvector/pgvector |
| Redis (server) | BSD-3-Clause / RSAL (per-version) | https://github.com/redis/redis |
| MinIO | AGPL-3.0 | https://github.com/minio/minio |
| Ollama | MIT | https://github.com/ollama/ollama |
| Grafana | AGPL-3.0 | https://github.com/grafana/grafana |
| Loki | AGPL-3.0 | https://github.com/grafana/loki |
| Promtail | AGPL-3.0 | https://github.com/grafana/loki |
| OpenTelemetry Collector | Apache-2.0 | https://github.com/open-telemetry/opentelemetry-collector |
| Flower (Celery) | BSD-3-Clause | https://github.com/mher/flower |
| Snakemake (CLI) | MIT | https://github.com/snakemake/snakemake |

> AGPL-3.0 services (MinIO, Grafana, Loki, Promtail) are consumed as separate
> processes over a network boundary. Meta Omix does **not** statically link
> or redistribute their code. The AGPL network-use clause applies to the
> operator of the deployed service, not to Meta Omix users who run them
> locally for personal research.

---

## Re-licensing or removal

If a dependency above changes license to a copyleft form that is incompatible with Meta Omix's Apache-2.0 distribution, the maintainer commits to:

1. Documenting the change in an ADR within 30 days.
2. Pinning to the last-compatible version while a replacement is evaluated.
3. Removing or replacing the dependency before the next minor release.

Reports of incorrect license attribution above are treated as bugs — please file an issue (or open a PR with the correction).
