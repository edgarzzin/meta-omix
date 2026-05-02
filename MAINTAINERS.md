# Maintainers

## Sole maintainer

| Role | GitHub | Responsibilities |
|---|---|---|
| Project lead, architect, sole reviewer | **[@edgarzzin](https://github.com/edgarzzin)** | Roadmap, architecture decisions (ADR), scientific direction, security response, release sign-off, BYOK + dual-use policy, every code path. |

Meta Omix is a single-maintainer project. There are **no co-maintainers, committers, or trusted reviewers** at this time. Every pull request requires explicit review and approval by **@edgarzzin** before merge. Branch protection rules and `CODEOWNERS` enforce this on the GitHub side.

## Decision-making

All decisions — architectural (ADR), scientific (scoring weights, ground-truth curation), product (scope per `metaomix-project.md` §22), security (responsible disclosure), and release (SemVer + tags) — are made by the sole maintainer. There is no committee, no quorum, and no rotating review duty. This is intentional: the project is small enough that a single owner with the full mental model produces faster, more coherent decisions than a distributed group.

If the project grows to a size where this stops scaling, that change will itself be documented as an ADR and the policy here updated.

## Contact

| Reason | Channel |
|---|---|
| Security vulnerability (private) | [GitHub Security Advisory](https://github.com/edgarzzin/meta-omix/security/advisories/new) — preferred |
| Security vulnerability (alternative) | Email the maintainer at the address listed on the GitHub profile of [@edgarzzin](https://github.com/edgarzzin) |
| Code-of-Conduct concern | Same email as above; report is confidential |
| General question, feature request | [GitHub Discussions](https://github.com/edgarzzin/meta-omix/discussions) or [Issues](https://github.com/edgarzzin/meta-omix/issues) |
| Commercial / institutional inquiries (Broad, NIH, ELIXIR, etc.) | Email the maintainer at the address listed on the GitHub profile |

Public issues for security or sensitive matters are **not** appropriate. Use the private advisory or email path.

## Areas of ownership (for `CODEOWNERS`)

| Area | Path | Owner |
|---|---|---|
| Backend core | `apps/api/app/{main,config,errors,db}/` | @edgarzzin |
| Scoring engine | `apps/api/app/services/scoring/` | @edgarzzin |
| Ingestion clients | `apps/api/app/services/ingestion/` | @edgarzzin |
| AI provider registry + BYOK | `apps/api/app/ai/`, `apps/api/app/settings_store/` | @edgarzzin |
| Storage abstractions | `apps/api/app/storage/` | @edgarzzin |
| Database migrations | `apps/api/app/db/migrations/versions/` | @edgarzzin |
| Frontend design tokens | `apps/web/styles/tokens.css` | @edgarzzin |
| Frontend components | `apps/web/components/` | @edgarzzin |
| Frontend data layer | `apps/web/lib/`, `apps/web/hooks/` | @edgarzzin |
| ADRs | `docs/adr/` | @edgarzzin |
| Governance + policies | `LICENSE`, `NOTICE`, `MAINTAINERS.md`, `SECURITY.md`, `GOVERNANCE.md`, `CODE_OF_CONDUCT.md` | @edgarzzin |
| CI / GitHub config | `.github/`, `.github/workflows/` | @edgarzzin |

## Becoming a maintainer

The bar is high and intentional:

1. Sustained, high-quality contribution over **6+ months**.
2. Demonstrated alignment with the scientific scope (`metaomix-project.md` §22) and the biosecurity policy (`SECURITY.md`).
3. Mutual agreement, documented as an ADR in `docs/adr/`.

Until that happens, the policy on this page stands.

## Emeritus

None.
