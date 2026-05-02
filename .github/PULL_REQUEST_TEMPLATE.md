<!--
Thanks for the PR. Please fill in every section. PRs that ship without a
backlog reference, a test plan, or a DCO sign-off are returned for revision.
-->

## What
<!-- One-paragraph summary of the change. -->

## Why
<!-- Motivation. Link the issue, the BACKLOG ID, or the ADR. -->

- Closes: #
- BACKLOG ID:
- ADR (if architectural):

## How
<!-- Brief technical approach. What file(s), what shape of change. -->

## Test plan
<!-- Concrete commands you ran. Paste output where it helps the reviewer. -->

- [ ] `pnpm --filter @metaomix/web lint && pnpm --filter @metaomix/web typecheck`
- [ ] `pnpm --filter @metaomix/web test`
- [ ] `( cd apps/api && uv run ruff check && uv run mypy app && uv run pytest -m 'not integration' )`
- [ ] `pnpm --filter @metaomix/web codegen:check` (if API surface changed)
- [ ] `docker compose up -d --build && curl localhost:8000/api/v1/health` (if runtime path changed)
- [ ] `pnpm --filter @metaomix/web bundle:budget` (if dependencies changed)

## Screenshots / curl output
<!-- For UI changes, attach a before/after. For API changes, paste a sample request. -->

## Checklist

- [ ] Commits are signed off (`git commit -s`) — required by the DCO check.
- [ ] Conventional Commit prefix used (`feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `BREAKING CHANGE:`).
- [ ] Unit tests added or updated for the changed logic.
- [ ] `BACKLOG.md` updated if a tracked item is touched.
- [ ] Public docs (`apps/docs/`, `README.md`) updated if user-visible.
- [ ] No secrets, real API keys, real tokens, or real personal data in the diff.
- [ ] No new commercial dependency introduced (or, if introduced, an ADR justifies it).
- [ ] No expansion of scope beyond `metaomix-project.md` §22.
- [ ] If touching cryptography / BYOK / secret storage: I've read `SECURITY.md` and the change does not weaken the encryption or the master-password handshake.
- [ ] If touching `tokens.css` or core layout: dark + light + density-compact all visually verified.
