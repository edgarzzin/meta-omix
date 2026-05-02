# Contributing to Meta Omix

Thanks for considering a contribution. Meta Omix is an open-source scientific instrument and the project takes review quality seriously. Read this page in full before opening your first PR — it will save us both time.

## TL;DR

```bash
# 1. Fork on GitHub, then clone your fork
git clone git@github.com:<your-user>/meta-omix.git
cd meta-omix

# 2. Tooling (mise resolves Node, pnpm, Python, uv from .mise.toml)
curl https://mise.run | sh
mise install

# 3. Install workspaces
pnpm install
( cd apps/api && uv sync )

# 4. Hooks
pnpm exec lefthook install
pre-commit install

# 5. Stack
docker compose up -d
docker compose exec api uv run alembic upgrade head

# 6. Develop
pnpm dev          # Next.js on :3000, hot-reload
# (the api auto-reloads via uvicorn --reload)

# 7. Branch + commit (DCO sign-off mandatory)
git switch -c feat/short-description
git commit -s -m "feat(scope): subject"
```

Open a pull request following the [PR template](.github/PULL_REQUEST_TEMPLATE.md).

## Ground rules

1. **The canonical specs are binding** — `metaomix-project.md`, `STACK.md`, `BACKLOG.md`, `docs/adr/`. Read them first. PRs that contradict an active ADR without superseding it are closed.
2. **Local-first is non-negotiable.** No PR may make a cloud service mandatory in the default `docker compose up` path.
3. **Biosecurity scope is fixed.** No PRs that turn the platform into a wet-lab protocol generator, pathogen optimiser, drug repurposing engine, or clinical decision tool. See `SECURITY.md`. The maintainer will not debate this.
4. **No telemetry without opt-in.** Period.
5. **Single-maintainer review.** All PRs are reviewed by [@edgarzzin](https://github.com/edgarzzin). Plan for a turnaround of a few days; complex PRs may take longer.

## Workflow

1. **Open an issue** describing the change first. For non-trivial work, propose an ADR in `docs/adr/` (see template at `docs/adr/0000-template.md`).
2. **Branch** from `main`: `git switch -c <type>/short-description`.
3. **Code** with [Conventional Commits 1.0](https://www.conventionalcommits.org/):
   - `feat(scope): subject` — new feature
   - `fix(scope): subject` — bug fix
   - `refactor(scope): subject` — no behaviour change
   - `perf(scope): subject` — performance improvement
   - `docs(scope): subject` — documentation only
   - `test(scope): subject` — tests only
   - `chore(scope): subject` — tooling, deps, CI
   - `BREAKING CHANGE:` footer for breaking changes
   `release-please` consumes this format to generate `CHANGELOG.md`.
4. **Sign off** every commit with `git commit -s -m "..."` — this is the
   [Developer Certificate of Origin](https://developercertificate.org/) check, enforced in CI.
5. **Run locally** before pushing:

   ```bash
   # Backend
   ( cd apps/api && uv run ruff check && uv run ruff format --check )
   ( cd apps/api && uv run mypy app )
   ( cd apps/api && uv run pytest --cov=app --cov-fail-under=80 )

   # Frontend
   pnpm --filter @metaomix/web lint
   pnpm --filter @metaomix/web typecheck
   pnpm --filter @metaomix/web test
   pnpm --filter @metaomix/web build

   # Codegen drift gate
   pnpm --filter @metaomix/web codegen:check
   ```

6. **Push** and open a pull request. Fill the template completely — the BACKLOG ID, the test plan, the screenshots/curl outputs.
7. **CI must pass.** All required checks are listed in `.github/BRANCH_PROTECTION.md`.
8. The maintainer reviews. Squash-merge after approval.

## Coding standards

### Python (`apps/api`)

- Python 3.12 only (pinned in `pyproject.toml` and `.python-version`).
- `ruff check` + `ruff format` for lint and format.
- `mypy --strict` for types. Zero `# type: ignore` without an explanation.
- Async-first: `httpx.AsyncClient`, `sqlalchemy.ext.asyncio`, `redis.asyncio`.
- Pydantic v2 for all I/O models. Subclass `app.schemas.common.ApiModel`.
- SQLAlchemy 2.0 declarative; one async session per request.
- No `print` — use `structlog` (`get_logger(__name__)`).
- Tests: `pytest` + `pytest-asyncio` + `respx` for HTTP mocking + `hypothesis` for property-based tests where invariants exist.

### TypeScript (`apps/web`)

- `tsconfig.json strict: true`, `noUncheckedIndexedAccess: true`. Zero `any` and zero `// @ts-ignore` without a justification comment.
- `biome` for lint and format.
- Server Components by default; `"use client"` only when the component touches browser APIs or React hooks.
- TanStack Query for server state, Zustand for UI state, `nuqs` for URL state.
- All HTTP calls go through `apps/web/lib/api-client.ts` — no `fetch` or `axios` shortcuts.
- No external CDN at runtime: self-host fonts, icons, assets.
- Accessibility: WCAG 2.2 AA mandatory. Keyboard-first, `prefers-reduced-motion` respected, focus rings visible.
- Lazy imports for heavy components: Plotly, React Flow, Monaco, React-PDF. Verified by `pnpm bundle:budget`.

### Commits

```
<type>(<scope>): <subject>

<body, 72-char wrapped, optional>

<footer — BREAKING CHANGE, refs #123, Co-Authored-By, etc.>

Signed-off-by: Your Name <your@email>
```

The DCO sign-off line is added automatically by `git commit -s`.

## Adding things

### A new BYOK provider

The contract lives in `apps/api/app/ai/providers/base.py`. Implement
`chat_completion`, `embed`, and `health_check`. Register in
`apps/api/app/ai/providers/registry.py`. Add a contract test in
`apps/api/tests/test_byok_providers.py` that exercises the provider through
`provider_registry` with `respx` mocks. The provider must fall back gracefully
to Ollama when its health check fails.

### A new ingestion source

Subclass `app.services.ingestion.base.IngestionClient`. Wire a circuit
breaker via `app.services.ingestion.circuit_breaker.breaker_registry.get(...)`.
Add `tier` to `app/routes/sources.py` `SOURCE_TIERS` (and amend `docs/adr/0003-sources-status-endpoint.md`).
Add a CLI subcommand in `app/cli.py`. Add tests with `respx` HTTP mocks.

### A new ADR

Copy `docs/adr/0000-template.md` to `docs/adr/NNNN-short-title.md`. Number
sequentially. Status starts as `proposed`; once merged it becomes `accepted`.

### A new dependency

Justify it in the PR description. Apache-2.0/MIT/BSD/MPL preferred. AGPL/GPL
direct dependencies require an ADR explaining the integration boundary
(consumed as a service vs. statically linked).

## Things that get a PR closed without merge

- Adding a non-OSS-compatible commercial dependency without an ADR.
- Removing or weakening the master-password / AES-GCM encryption path.
- Expanding scope beyond `metaomix-project.md` §22 (drug repurposing, wet-lab orchestration, clinical decision support).
- Disabling, weakening, or routing around any branch-protection rule (`.github/BRANCH_PROTECTION.md`).
- Skipping `Signed-off-by` (DCO).
- Mass-formatting commits that mix unrelated changes.

## Code of Conduct

By participating, you agree to abide by [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md). Reports go to the address on the maintainer's GitHub profile.

## Security

Vulnerabilities go through the private channel described in [`SECURITY.md`](./SECURITY.md). Never open a public issue for a security bug.

## Licensing

By submitting a contribution you agree that your work will be licensed under the [Apache License 2.0](./LICENSE), the same license as the project, and that you have the right to make that contribution (the DCO sign-off is the formal attestation).
