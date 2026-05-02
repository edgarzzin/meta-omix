---
slug: /operations
title: Operations
sidebar_position: 6
---

# Operations

## Backup & restore

Nightly `pg_dump` runs via Celery Beat (`backup-postgres-nightly`),
compresses with `--format=custom --compress=9` and uploads to the active
storage backend under `backups/postgres/`. Retention is 30 days by default.

Manual backup:

```bash
docker compose exec api uv run metaomix-cli backup --retention 30
```

Full restore procedure: see
[`docs/operations/postgres-backup.md`](https://github.com/metaomix/metaomix/blob/main/docs/operations/postgres-backup.md).

## Observability

Optional Grafana stack via `docker-compose.observability.yml`:

```bash
docker compose -f docker-compose.yml -f docker-compose.observability.yml up -d
```

Browse:

- `http://localhost:9090` — Prometheus
- `http://localhost:3001` — Grafana (anonymous viewer enabled)
- `http://localhost:3100` — Loki

Three dashboards are provisioned automatically:

1. **API health** (request rate, p95 latency, 5xx ratio, open circuits).
2. **Ingestion stats** (records per source, refresh runs, rate-limit rejections).
3. **AI provider metrics** (calls per provider, p95 latency, embedding cache hit ratio).
