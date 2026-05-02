---
slug: /architecture
title: Architecture
sidebar_position: 2
---

# Architecture

```text
┌────────────────────────────────────────────┐
│        User's machine (docker compose)     │
│                                            │
│  Next.js 15 ─── FastAPI ─── Postgres+pgvector
│                    │                       │
│                Celery worker · Redis       │
│                    │                       │
│                MinIO · Ollama              │
└────────────────────────────────────────────┘
                  │
   only public APIs (NCBI · EBI · Zenodo)
                  │
   only when BYOK key set: Anthropic / OpenAI / Mistral / Gemini / Bedrock / Azure / Cohere
```

See [STACK.md](https://github.com/metaomix/metaomix/blob/main/STACK.md) for
the canonical, vinculante description of every dependency.
