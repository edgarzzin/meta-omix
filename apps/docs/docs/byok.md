---
slug: /byok
title: BYOK — Bring Your Own Keys
sidebar_position: 5
---

# BYOK

METAOMIX **never** ships keys. Every cloud provider is opt-in via
`Settings → AI Providers`. Keys are AES-GCM-256 encrypted with a master
key derived from either the OS keychain or an Argon2id-protected master
password.

## Supported providers

| Domain               | Capabilities                  |
| -------------------- | ----------------------------- |
| `ai.anthropic`       | summarize · classify          |
| `ai.openai`          | summarize · embed · classify  |
| `ai.openai_compatible` | any OpenAI-compatible URL   |
| `ai.groq`            | summarize                     |
| `ai.mistral`         | summarize · embed             |
| `ai.gemini`          | summarize · embed · vision    |
| `ai.cohere`          | embed · rerank · classify     |
| `ai.bedrock`         | summarize (Claude/Llama/Titan)|
| `ai.azure_openai`    | summarize · embed (deployment-based) |

## Fallback policy

When a preferred provider returns 401/429/5xx the registry falls back
through the candidate list and tags the response with
`fallback_used=true` and `fallback_reason="…"`. The frontend renders a
yellow `(fallback)` badge so users always see the actual origin of any
generated content.

## Audit log

Every secret create / update / rotate / delete / use / test event is
recorded in `audit_logs`. View them at `/settings/audit` or via:

```bash
curl http://localhost:8000/api/v1/settings/audit?event_prefix=secret.
```
