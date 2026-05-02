---
slug: /getting-started
title: Getting started
sidebar_position: 1
---

# Getting started

METAOMIX is a **local-first** AI platform for discovering underexplored
biological datasets. Everything runs on your machine; cloud providers are
strictly opt-in via BYOK.

## Prerequisites

- Docker + Docker Compose v2
- 8 GB RAM (16 GB recommended for local LLM)
- 6–14 GB disk

## 3-command quickstart

```bash
git clone https://github.com/metaomix/metaomix.git
cd metaomix
docker compose up -d
```

Open `http://localhost:3000`. Optionally pull a local model:

```bash
docker compose exec ollama ollama pull qwen2.5:7b
```

## Where data lives

| Path                                  | Contents                  |
| ------------------------------------- | ------------------------- |
| `~/.local/share/metaomix/postgres`    | Postgres + pgvector data  |
| `~/.local/share/metaomix/minio`       | Object storage            |
| `~/.local/share/metaomix/ollama`      | Local LLM models          |
| `~/.local/share/metaomix/hf-cache`    | sentence-transformers / scispacy |

Backups are written nightly to `metaomix/backups/postgres/` in MinIO.
See [Operations · Backup & restore](operations.md).
