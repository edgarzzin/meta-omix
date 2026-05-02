# Branch protection — Meta Omix

The rules below are not enforced by code in this repository — they are GitHub server-side settings. Apply them once, after the first push, at:

> `https://github.com/edgarzzin/meta-omix/settings/branches`

This file documents the canonical configuration so we can audit drift later.

## `main` — primary branch

| Setting | Value |
|---|---|
| Branch name pattern | `main` |
| Require a pull request before merging | ✅ |
| Required approving reviews | **1** (the sole `CODEOWNERS` reviewer) |
| Dismiss stale pull request approvals when new commits are pushed | ✅ |
| Require review from Code Owners | ✅ |
| Require approval of the most recent reviewable push | ✅ |
| Require status checks to pass before merging | ✅ |
| Require branches to be up to date before merging | ✅ |
| Required status checks | see list below |
| Require conversation resolution before merging | ✅ |
| Require signed commits | ✅ |
| Require linear history | ✅ |
| Require deployments to succeed before merging | ❌ |
| Lock branch | ❌ |
| Restrict who can push to matching branches | only `@edgarzzin` (PR-only for everyone else) |
| Allow force pushes | **NEVER** |
| Allow deletions | **NEVER** |
| Include administrators | ✅ — the maintainer self-restricts. Best practice; prevents accidental direct pushes from a shell with admin token. |

### Required status checks (case-sensitive — match the workflow `name:`)

These must succeed on the PR branch before merge is allowed:

```
Lint & typecheck (web)
Lint & typecheck (api)
Tests (api)
Tests (web)
OpenAPI codegen drift check (FE-GAP-010)
Bundle budget (entry < 130 KB gz · FE-GAP-080)
Storybook a11y (axe-core)
Lighthouse a11y (≥ 95)
Playwright E2E (12 flows · FE-GAP-073)
Visual regression (22 routes · FE-GAP-071)
Security / gitleaks
Security / codeql-python
Security / codeql-javascript
Security / trivy
Security / osv-scanner
Security / dco
Security / dependency-review
```

If a check is renamed in `.github/workflows/*.yml`, update the protection rule **before** the rename merges; otherwise the renamed check will not gate the next PR.

## `release-please--*` — automated release PRs

| Setting | Value |
|---|---|
| Branch name pattern | `release-please--*` |
| Require pull request review | ❌ — `release-please` produces these PRs deterministically; CI gates merge |
| Require status checks | ✅ — same list as `main` |
| Required signed commits | ✅ |

The maintainer reviews and merges these PRs themselves — that triggers the SemVer tag and the GHCR image publish.

## Tag protection

Settings → Tags → New rule:

| Pattern | Allowed | Notes |
|---|---|---|
| `v*` | only `@edgarzzin` | Release tags. Created by `release-please` on merge of a release PR; nobody else should push tags matching this pattern. |

## Repository-level "About" block

Set under `Settings → General → About`:

- Description: **Discover underexplored biomedical datasets through transparent, deterministic scoring.**
- Website: `https://docs.metaomix.org` (or whatever domain you publish to; until then, leave blank or use the GitHub Pages URL once the docs workflow runs).
- Topics: `bioinformatics`, `biomedical-data`, `dataset-discovery`, `scoring`, `llm`, `open-source`, `fastapi`, `nextjs`, `snakemake`, `geo`, `sra`, `single-cell`, `scientific-software`, `local-first`, `byok`.

## Repository-level features

Settings → General → Features:

- Issues — ✅
- Discussions — ✅
- Projects — optional (off by default)
- Wiki — ❌ (we use `apps/docs/`)
- Sponsorships — opt in if `.github/FUNDING.yml` is added later.

## Pull request settings

Settings → General → Pull Requests:

- Allow merge commits — ❌
- Allow squash merging — ✅ (default merge method)
- Allow rebase merging — ❌
- Always suggest updating pull request branches — ✅
- Allow auto-merge — ✅ (let `release-please` PRs auto-merge once CI is green; manual approval still required for everything else via review rules above)
- Automatically delete head branches — ✅

## Actions permissions

Settings → Actions → General:

- Workflow permissions — **Read repository contents and packages permissions** (default-restricted; explicit `permissions:` blocks per workflow grant only what each job needs)
- Allow GitHub Actions to create and approve pull requests — ❌

## Security

Settings → Code security and analysis:

- Dependency graph — ✅
- Dependabot alerts — ✅
- Dependabot security updates — ✅
- Dependabot version updates — ✅ (config in `.github/dependabot.yml`)
- Code scanning (CodeQL) — ✅ (config in `.github/workflows/security.yml`)
- Secret scanning — ✅
- Push protection — ✅ (blocks pushes containing high-confidence secrets)
- Private vulnerability reporting — ✅

## Pages

Settings → Pages:

- Source — **GitHub Actions**
- Workflow that publishes — `.github/workflows/docs.yml` (Docusaurus build → `gh-pages`).

## Packages (linked to GHCR)

Settings → Packages:

- Link `ghcr.io/edgarzzin/meta-omix-api` and `ghcr.io/edgarzzin/meta-omix-web` to this repository so the package pages reference the source repo and inherit the `LICENSE`.
