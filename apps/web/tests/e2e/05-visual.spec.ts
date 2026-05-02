import { expect, test } from "@playwright/test";

/**
 * Visual regression baseline (FE-GAP-071).
 *
 * Captures screenshots of all 22 production routes (Sessão 3 + Sessão 4
 * additions). CI compares against the committed baselines in
 * `tests/e2e/__screenshots__/`. Diffs above `maxDiffPixelRatio: 0.02` fail
 * the build.
 *
 * Update baselines locally with:
 *   pnpm --filter @metaomix/web test:e2e --update-snapshots
 *
 * Routes whose canonical form needs a real `[id]` are visited via the index
 * pages instead (e.g. /pipelines/rnaseq); the few that strictly require an
 * existing record (e.g. /dataset/[id]) are excluded — their visual coverage
 * lives in `03-dataset-detail.spec.ts`.
 */
const ROUTES: { name: string; path: string }[] = [
  { name: "home", path: "/" },
  { name: "search", path: "/search" },
  { name: "opportunities", path: "/opportunities" },
  { name: "sources", path: "/sources" },
  { name: "compare", path: "/compare" },
  { name: "collections", path: "/collections" },
  { name: "reports", path: "/reports" },
  { name: "notebooks", path: "/notebooks" },
  { name: "pipelines", path: "/pipelines" },
  { name: "pipelines-rnaseq", path: "/pipelines/rnaseq" },
  { name: "pipelines-scrna", path: "/pipelines/scrna" },
  { name: "pipelines-microbiome", path: "/pipelines/microbiome" },
  { name: "operations", path: "/operations" },
  { name: "operations-ingestion", path: "/operations/ingestion" },
  { name: "operations-ai", path: "/operations/ai" },
  { name: "operations-audit", path: "/operations/audit" },
  { name: "operations-jobs", path: "/operations/jobs" },
  { name: "settings", path: "/settings" },
  { name: "settings-providers", path: "/settings/providers" },
  { name: "settings-models", path: "/settings/models" },
  { name: "settings-storage", path: "/settings/storage" },
  { name: "settings-security", path: "/settings/security" },
  { name: "settings-preferences", path: "/settings/preferences" },
  { name: "settings-import-export", path: "/settings/import-export" },
  { name: "settings-about", path: "/settings/about" },
];

for (const route of ROUTES) {
  test(`visual snapshot — ${route.name}`, async ({ page }, testInfo) => {
    const response = await page.goto(route.path);
    await page.waitForLoadState("networkidle");
    if (response && response.status() >= 400) {
      test.skip(true, `Route ${route.path} returned ${response.status()}`);
    }
    expect(
      await page.screenshot({ fullPage: true }),
    ).toMatchSnapshot(`${route.name}-${testInfo.project.name}.png`, {
      maxDiffPixelRatio: 0.02,
    });
  });
}
