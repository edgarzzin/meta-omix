# Security policy

Meta Omix is a scientific instrument. People are going to point it at sensitive
research questions, run it on infrastructure that handles protected health
information, and feed it API keys for cloud LLMs. The project owes them a
clear, predictable security posture.

This document is that posture.

## Supported versions

| Version | Supported |
|---|---|
| `0.2.x` | ✅ |
| `< 0.2`  | ❌ — pre-release; please upgrade |

Pre-1.0 releases follow [Semantic Versioning](https://semver.org/). Breaking
changes between minor versions are possible while we converge on the v1.0 API.
Patch releases (`0.2.x`) are strictly backward-compatible.

## Reporting a vulnerability

**Do not open a public issue.** Public reports give attackers a head-start
between disclosure and patch.

Use one of the private channels:

1. **Preferred** — [GitHub Security Advisory](https://github.com/edgarzzin/meta-omix/security/advisories/new).
   Github encrypts the report and routes it to the maintainer.
2. **Alternative** — email the address listed on the GitHub profile of
   [@edgarzzin](https://github.com/edgarzzin). Subject prefix: `[SECURITY]`.

Include, at minimum:

- A clear description of the issue.
- Reproduction steps (commands, payloads, configuration).
- Affected version(s) and commit SHA.
- Your assessment of the impact.
- Whether you want public credit in the eventual advisory.

If you can attach a Proof-of-Concept that confirms exploitability without
risking real systems, please do.

## Disclosure timeline

| Day | Milestone |
|----:|---|
| 0 | Report received. |
| 5 | Acknowledgement and triage outcome (accepted, requesting more info, or out-of-scope, with reasoning). |
| 30 | Patch shipped, or coordinated mitigation if a full patch is more time. |
| 90 | Public advisory published, regardless of patch status. Coordination on the timeline is welcome before this point. |

If a vulnerability is being actively exploited, the timeline compresses
proportionally and the advisory may be published the same day as the patch.

## Scope

### In-scope

- The Meta Omix backend (`apps/api/`).
- The Meta Omix frontend (`apps/web/`).
- The CLI (`metaomix-cli`).
- The official Docker images published to `ghcr.io/edgarzzin/meta-omix-{api,web}`.
- The BYOK encryption layer (`apps/api/app/settings_store/`).
- The Snakemake pipelines under `pipelines/snakemake/` insofar as they ship
  with the project and write to the official storage backends.

### Out of scope

- Third-party services accessed via BYOK (Anthropic, OpenAI, Bedrock, Groq,
  Mistral, Gemini, Cohere, Azure OpenAI, Voyage). Report vulnerabilities in
  those upstream.
- Self-hosted Meta Omix deployments where the user has modified the default
  configuration (e.g. exposed ports beyond `127.0.0.1`, disabled the master
  password). The project's threat model assumes the documented defaults.
- Vulnerabilities that require physical access to the host.
- Self-XSS in development-only routes (`/onboard?force=…` style flags).
- Theoretical attacks against modern AES-GCM with proper nonces and
  authenticated decryption.

## Threat model (summary)

- **Local-first.** The default deployment binds to `127.0.0.1` only. No
  outbound calls except to public scientific APIs (NCBI, EBI, Zenodo) and to
  whichever BYOK endpoints the user has explicitly configured.
- **BYOK keys** are encrypted at rest with **AES-GCM 256**, master key derived
  from the OS keychain (`keyring`) or **Argon2id** from a master password.
  See `docs/adr/0001-scoring-weights-v1.md` for cryptographic context, and
  `apps/api/app/settings_store/` for the implementation.
- **No telemetry by default.** Sentry, OpenTelemetry, and similar exporters
  are off unless the user opts in via env var.
- **The maintainer never has access to user secrets.** There is no central
  service, no key escrow, no remote logging of secret material.

## Encryption and secrets

- Data-at-rest secrets: AES-GCM 256 with a 96-bit nonce per record. Master
  key lives in the OS keychain by default; alternative is Argon2id derivation
  from a master password (`memory_cost=65536`, `time_cost=3`, `parallelism=4`).
- Data-in-transit: HTTPS to upstream BYOK providers; HTTP between containers
  on the docker compose network (defaults bind to localhost only).
- Master-password rotation re-wraps every existing secret (`SettingsStore.rewrap_all`).
- Audit log records every secret event (`secret.created`, `secret.updated`,
  `secret.rotated`, `secret.deleted`, `secret.used`) so administrators can
  reconstruct who-touched-what without reading the secret material.

## Dual-use and biosecurity

Meta Omix exists for **discovery, ranking, and computational analysis
suggestion** of public biological datasets. Pull requests, forks, or
extensions that move the project toward any of the following are rejected
on principle and the maintainer will close them:

- Drug repurposing recommendation engines.
- Protein design or pathogen optimisation.
- Wet-lab protocol generation.
- Clinical decision support.
- Anything listed under `EXT-*` in `BACKLOG.md` §15 / `metaomix-project.md` §23.

This is a policy decision, not a technical one. The maintainer will not
debate it.

## Known accepted risks

The project ships with a small number of consciously-accepted risks. They
live in `docs/security/accepted-risks.md` (created with the first entry).
Examples that may end up there over time:

- The default master-password fallback is convenience-oriented; users with
  HIPAA-grade requirements should configure the OS keychain provider instead.
- Plotly.js is loaded for volcano-plot rendering and pulls a large dependency
  graph; it is lazy-imported so it never enters the entry chunk.

## Acknowledgements

Researchers who disclose responsibly receive credit in the public advisory
and in `CHANGELOG.md` for the patch release that addresses the issue, unless
they request anonymity. Sustained, repeated quality reports may be invited
to a private "trusted reporter" group at the maintainer's discretion.

## Cryptographic note

Meta Omix is **not** a cryptographic primitive library. It uses well-tested
upstream libraries (`cryptography`, `argon2-cffi`, `keyring`) and conforms
to their recommended usage. We do not roll our own crypto, and we do not
recommend that anyone else does either.
