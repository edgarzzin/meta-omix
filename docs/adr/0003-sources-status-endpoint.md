# ADR-0003 — Dedicated `/sources/status` endpoint and tier classification

- **Status:** accepted
- **Date:** 2026-05-02
- **Sessions:** 4
- **Supersedes:** —
- **Superseded by:** —
- **Backlog reference:** `FE-GAP-024`

## Context

The Sessão-3 `/sources` page consumed `/datasets/stats` and synthesised per-source health from a histogram of `by_source` counts. That worked as a placeholder but conflated two facts:

1. **How many records were ingested per source?** (a property of `datasets`)
2. **Is each source healthy *right now*?** (a property of the live ingestion pipeline)

Conflating those forced the UI to invent a fake "healthy" boolean from a record count, which is structurally wrong: a source can have thousands of historical records and still be circuit-broken-open today.

We need a first-class endpoint that the UI can rely on without inference.

## Decision

Add `GET /api/v1/sources/status` returning a list of `SourceStatusItem`:

```ts
{
  name: string,
  tier: 1 | 2 | 3,
  description: string,
  healthy: boolean,
  last_sync: string | null,   // ISO timestamp
  records_total: number,
  error_rate_24h: number,     // 0..1
  circuit_open: boolean
}
```

**Aggregation rules** (implemented in `apps/api/app/routes/sources.py`):

- `records_total` and `last_sync` come from `datasets` grouped by `source` (`COUNT(*)` and `MAX(updated_at)`).
- `error_rate_24h` is computed from `audit_logs` rows with `event LIKE 'ingestion.%'` and `target_type = 'source'` in the last 24 hours: failures / (ok + failures).
- `circuit_open` is read from `breaker_registry.snapshot()` — the live in-memory state of the per-source circuit breaker.
- `healthy = not circuit_open and error_rate_24h < 0.5`.

**Tier classification** lives in `SOURCE_TIERS` inside the route module, not in a database table. The tier is a product/policy decision, not data. Promoting `Reactome` from Tier-3 to Tier-2 (or any equivalent re-shuffle) requires amending this ADR via PR.

| Tier | Sources |
|------|---------|
| 1 | GEO, PubMed, iCite |
| 2 | SRA, Zenodo, EuropePMC |
| 3 | ENA, HCA, ExpressionAtlas, OpenTargets |

## Consequences

### Positive
- The UI consumes a single, semantically correct payload.
- Tier promotions are gated by ADR review.
- Circuit-breaker state surfaces directly to operators.

### Negative
- Two endpoints (`/datasets/stats` and `/sources/status`) overlap on `records_total`; consumers must pick the right one.
- Tier source-of-truth lives in code, not in the database; new sources require a code change.

### Mitigation
- The duplication is intentional: `/datasets/stats` is for content discovery, `/sources/status` is for ingestion health. They are *queried by different consumers*.
- If we ever need user-managed source registries (currently out of scope, see `metaomix-project.md` §23), this becomes a `sources` table and the ADR is superseded.

## Alternatives considered

1. **Overload `/datasets/stats` with health fields.** Rejected — already three pages depend on its current shape; adding fields is fine, adding semantics is risky.
2. **Compute everything client-side from `audit_logs` + `datasets` separately.** Rejected — three round-trips per page load and the circuit-breaker state is server-only.
3. **Persist tier in a database column on a new `sources` table.** Rejected as premature: list of sources changes once per quarter at most; ADR is the right governance for this cadence.
