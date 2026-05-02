# Governance

Meta Omix follows a **Benevolent Dictator** model with a single maintainer ([@edgarzzin](https://github.com/edgarzzin)) holding final authority across the project. This document records how that authority is exercised, what limits constrain it, and how it would change if the project ever grows past one person.

## Roles

| Role | Who | Rights |
|---|---|---|
| **Maintainer** | [@edgarzzin](https://github.com/edgarzzin) | Final say on every architectural, scientific, scope, security, and release decision. Sole `CODEOWNERS` reviewer. Sole signer of release tags. |
| **Contributor** | Anyone whose pull request, issue, or discussion has been reviewed | Standing invitation to keep contributing. No special rights — every PR goes through the same review. |
| **User** | Researchers and operators running Meta Omix | Right to file issues, request features, ask questions in Discussions, and expect the maintainer to respect the documented commitments (local-first, BYOK, scope, security). |

There are **no committers, co-maintainers, or trusted reviewers** at this time. Adding any of those is itself a governance decision that requires an ADR (see "Adding maintainers" below).

## Decision-making

Decisions are categorised by impact. Each tier has a different process.

### Tier 1 — Day-to-day (PR review)

- Bug fixes, small features, refactors, doc updates, dep bumps from `dependabot`.
- **Process**: contributor opens a PR; maintainer reviews; CI must pass; maintainer squash-merges.
- **No ADR required** unless the change introduces a new pattern.

### Tier 2 — Architectural

- New cross-cutting pattern (e.g. introducing a new state-management library, restructuring `apps/api/app/services/`).
- New external integration with a sustained operational footprint.
- Schema changes that affect the public API contract.
- **Process**: contributor (or maintainer) writes an ADR in `docs/adr/NNNN-short-title.md`. Status starts as `proposed`. PR lands the ADR in `accepted` state along with the implementation.
- **Veto authority**: maintainer.

### Tier 3 — Scope

- Anything that pushes Meta Omix beyond `metaomix-project.md` §22.
- **Process**: rejected on principle. The maintainer will explain why and link to this section. Examples: drug repurposing, protein design, wet-lab orchestration, clinical decision support.
- **No appeals.** The biosecurity policy is intentionally rigid.

### Tier 4 — Security

- Vulnerability triage and patch sign-off.
- **Process**: defined in `SECURITY.md`. Private advisory → patch → coordinated disclosure.
- **Sole authority**: maintainer.

### Tier 5 — Release

- SemVer tags, CHANGELOG curation, GHCR image publish.
- **Process**: `release-please` PR is automatically opened by the workflow on every push to `main` whose commits include `feat:`/`fix:`/`BREAKING CHANGE:` footers. Maintainer merges the release PR; the tag, CHANGELOG, and image publish follow automatically.
- **Sole authority**: maintainer.

## Architecture Decision Records (ADRs)

ADRs live in `docs/adr/NNNN-title.md` and follow a [Michael Nygard-style template](https://github.com/joelparkerhenderson/architecture-decision-record):

```
# ADR-NNNN — Short title

- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD
- Backlog reference: <ID> (optional)

## Context
What forced the decision.

## Decision
What we decided to do.

## Consequences
What this costs us.

## Alternatives considered
What we explicitly rejected and why.
```

Once **accepted**, an ADR is **immutable**. Superseding ADRs link forward and back. Existing ADRs:

- `docs/adr/0001-scoring-weights-v1.md` — scoring formula calibration.
- `docs/adr/0002-metadata-quality-v2.md` — metadata-quality scoring revision.
- `docs/adr/0003-sources-status-endpoint.md` — source-tier classification policy.
- `docs/adr/0004-doc-011-recategorization.md` — demo-video item moved P1 → P2.

## Adding maintainers

A second maintainer would be a meaningful change in how this project operates. The bar:

1. Sustained, high-quality contribution over **6+ months**, demonstrated across multiple subsystems (not just one corner of the codebase).
2. Demonstrated alignment with the scientific scope and the biosecurity policy. Disagreements about scope are fine; trying to expand it is disqualifying.
3. Mutual agreement, documented as an ADR. The ADR records: who, when, ownership areas, and the rationale.

If the project hits a maintainability ceiling before that bar is met, the maintainer documents the situation in an ADR and the project's response (move some areas to a separate repo, narrow scope, slow cadence, etc.).

## Trademarks and naming

- "Meta Omix" is the project name.
- The logo (`apps/docs/static/img/logo.svg`) and name are **not** registered trademarks. The maintainer reserves the right to clarify or restrict use of either if a derivative product creates user confusion.
- Forks, redistributions, and derivative works are welcome under the [Apache License 2.0](./LICENSE), with the standard non-endorsement and non-confusion requirements.
- "Meta Omix Inc.", "Meta Omix Cloud", and similar commercial uses of the name require maintainer permission.

## Versioning

[Semantic Versioning](https://semver.org/). Pre-1.0:

- Patch (`0.x.y` → `0.x.(y+1)`): backward-compatible fixes.
- Minor (`0.x.y` → `0.(x+1).0`): may include breaking changes between minor versions while we converge on v1.0. Listed prominently in `CHANGELOG.md`.
- Major (`0.x` → `1.x`): tagged once the public API is stable and the project has soaked under sustained external use.

## Funding and sustainability

Meta Omix is a non-commercial project at this time. If commercial sustainability is later considered (sponsorship, grants, foundation funding):

- The OSS version remains fully functional and locally usable. No artificial restriction shipped to push users toward a hosted variant.
- Acceptance of any funding (grant, foundation, sponsor) is documented as an ADR with the conditions and any disclosure obligations.
- A dual-license or open-core fork is **not** anticipated and would require an ADR + community discussion of at least 30 days before any change.

## Changing this document

Mutations to `GOVERNANCE.md` go through the Tier-2 process: an ADR is required, the change is reviewed in the open, and the diff is merged via PR like any other architectural change. The single-maintainer assertion at the top of this page can only be relaxed once an ADR for "adding maintainers" has been merged.
