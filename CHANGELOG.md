# Changelog

All notable changes to METAOMIX are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.0.0 (2026-05-24)


### Features

* initial public release of Meta Omix v0.2.0 ([4879fe0](https://github.com/edgarzzin/meta-omix/commit/4879fe0dc920620d6441034c5719db3740f5480e))

## [Unreleased]

### Added — Sessão 2 (2026-05-01)
- **Tier 3 ingestion clients:** ENA (`PRJEB`/`ERX` + free-text), HCA Data Portal (Azul service), Expression Atlas (EBI), Open Targets GraphQL (gene-disease associations with `genetic_score`).
- **Refresh + circuit breaker:** nightly RedBeat task `refresh_stale_datasets`, per-source circuit breaker with audit log + Prometheus gauge.
- **Scoring v2:** Metadata Quality Checklist v2 (10 weighted fields + non-linear penalty curve, ADR-0002), score histogram in `/datasets/stats`, `/datasets/compare` endpoint, narrative `/datasets/{id}/explain` via the active LLM with provenance.
- **5 new BYOK providers:** Mistral, Google Gemini, AWS Bedrock, Azure OpenAI, Cohere (chat + embed + rerank). Embedding cache in Redis, incremental re-embedding by SHA1 hash, structured-output wrapper (`extract`), scispacy + UMLS NER pipeline.
- **BYOK governance:** audit log on every secret event, real-latency provider test, automatic fallback with `fallback_used`/`fallback_reason` metadata, per-task model selector, export/import (no secrets).
- **Backend infra:** DuckDB ad-hoc engine, automated `pg_dump` to MinIO with retention + restore runbook, slowapi per-endpoint rate limit, optional `X-API-Key` middleware.
- **Frontend pages:** `/collections` + `/collections/[id]` with `@dnd-kit` drag-drop and JSON export, `/reports` TanStack table, `/reports/[id]` serif reading mode + sticky TOC + Print + Export PDF (`react-pdf` lazy), `/notebooks` list + .ipynb download, `/search` with full facets + URL chips.
- **Polish + a11y:** global `prefers-reduced-motion` enforcement, scroll restoration, optimistic save mutation, Storybook 8 with axe-core CI, Lighthouse a11y ≥ 95 enforced in CI.
- **Scientific components:** `<CitationTimeline>`, `<VolcanoPlotEmbed>` (lazy Plotly), `<SampleMatrix>` (server-rendered PNG + CSV), `<ProvenanceBadge>` with prompt audit popover + copy-to-clipboard.
- **Observability:** OpenTelemetry on by default, OTel collector, Loki + Promtail wiring, three Grafana dashboards provisioned (API health / ingestion stats / AI providers).
- **QA:** Vitest coverage threshold (60% lines), Playwright E2E suite (5 flows), visual regression baseline, `hypothesis` property-based scoring tests.
- **Pipelines:** Snakemake RNA-seq (STAR/Salmon → DESeq2 with pydeseq2), single-cell scanpy on PBMC 3k, microbiome (DADA2 wrapper + scikit-bio diversity).
- **Distribution + docs:** multi-arch image builds with cosign-signed SBOMs, `release-please` automation, Docusaurus site at `apps/docs/` deployed to GitHub Pages, demo video script + storyboard + recording commands.

### Notes
- `SCI-002` is `superseded by BE-SCORE-010`; an additional Bayesian-optimisation refinement script ships in `apps/api/app/scripts/calibrate_weights_bayesian.py` for the second calibration round once human ground-truth labels arrive.
- `DOC-011` remains `in_progress` until a human records and uploads the demo video; the README contains a `<!-- VIDEO_URL -->` placeholder.

### Added — Sessão 1 (2026-05-01)
- Initial monorepo scaffolding (Sessão 1 — Fundação per `STACK.md` §22).
- Foundational documents: `metaomix-project.md`, `STACK.md`, `FRONTEND.md`.
- Apache 2.0 license, governance docs.

[Unreleased]: https://github.com/metaomix/metaomix/compare/HEAD
