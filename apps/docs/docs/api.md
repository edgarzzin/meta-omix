---
slug: /api
title: API reference
sidebar_position: 7
---

# API reference

The OpenAPI spec lives at `/openapi.json` on the running API:

```bash
curl http://localhost:8000/openapi.json | jq '.paths | keys[]'
```

Key endpoints:

| Method | Path                                  | Purpose                          |
| ------ | ------------------------------------- | -------------------------------- |
| GET    | `/api/v1/datasets`                    | List datasets                    |
| GET    | `/api/v1/datasets/{id}`               | Detail                           |
| POST   | `/api/v1/datasets/ingest`             | Trigger Tier 1–3 ingestion (5/min) |
| POST   | `/api/v1/datasets/compare`            | Side-by-side comparison          |
| POST   | `/api/v1/datasets/{id}/explain`       | Narrative explanation (LLM)      |
| GET    | `/api/v1/datasets/stats`              | Counts + score histogram         |
| GET    | `/api/v1/datasets/opportunities`      | Discovery dashboard              |
| GET    | `/api/v1/datasets/{id}/sample-matrix.png` | Heatmap PNG                  |
| POST   | `/api/v1/search`                      | Full-text + semantic search      |
| GET    | `/api/v1/collections`                 | Collections                      |
| POST   | `/api/v1/notebooks/generate`          | Generate `.ipynb` starter        |
| GET    | `/api/v1/settings/providers`          | List BYOK providers              |
| GET    | `/api/v1/settings/audit`              | Audit log                        |
