---
slug: /ingestion
title: Data ingestion
sidebar_position: 4
---

# Data ingestion

| Source            | Tier | Status   | Accession examples |
| ----------------- | ---- | -------- | ------------------ |
| GEO               | 1    | done     | `GSE123456`        |
| PubMed            | 1    | done     | `PMID:12345678`    |
| iCite             | 1    | done     | (citations)        |
| SRA               | 2    | done     | `SRP123456`        |
| Zenodo            | 2    | done     | `record:12345`     |
| Europe PMC        | 2    | done     | (PubMed fallback)  |
| ENA               | 3    | done     | `PRJEB12345`       |
| Expression Atlas  | 3    | done     | `E-MTAB-100`       |
| Open Targets      | 3    | done     | `EFO_0000249`      |
| HCA Data Portal   | 3    | done     | UUID               |

CLI:

```bash
docker compose exec api uv run metaomix-cli ingest geo --term "alzheimer" --max 50
docker compose exec api uv run metaomix-cli ingest ena --term PRJEB12345
docker compose exec api uv run metaomix-cli ingest hca --term <uuid>
```

A nightly RedBeat schedule re-fetches metadata + citations for any dataset
older than 24h (`refresh_stale_datasets`).
