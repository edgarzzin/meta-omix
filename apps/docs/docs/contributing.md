---
slug: /contributing
title: Contributing
sidebar_position: 8
---

# Contributing

See [CONTRIBUTING.md](https://github.com/metaomix/metaomix/blob/main/CONTRIBUTING.md)
in the repo. Highlights:

- Conventional commits (`feat:`, `fix:`, `docs:` …) so release-please can
  generate the changelog automatically.
- `pre-commit run --all-files` before pushing.
- Backend tests must keep `pytest --cov=app --cov-fail-under=80` green.
- Frontend tests must keep `vitest` ≥ 60% on `components/`, `lib/`, `hooks/`.
- Visual regression baselines live in
  `apps/web/tests/e2e/__screenshots__/`. Update with
  `pnpm --filter @metaomix/web test:e2e --update-snapshots`.
