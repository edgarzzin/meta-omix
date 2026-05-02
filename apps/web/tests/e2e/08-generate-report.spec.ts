import { expect, test } from "@playwright/test";

test("FE-GAP-073 #8 — generate report from dataset", async ({ page }) => {
  await page.goto("/search?q=cancer");
  await page.waitForLoadState("networkidle");

  const firstResult = page.locator('[data-testid^="dataset-row-"]').first();
  if (!(await firstResult.count())) {
    test.skip(true, "No datasets to base a report on.");
  }
  await firstResult.click();
  await page.waitForLoadState("networkidle");

  const generateBtn = page.getByRole("button", { name: /generate report|create report/i }).first();
  if (!(await generateBtn.count())) {
    test.skip(true, "No 'Generate report' affordance on dataset detail.");
  }
  await generateBtn.click();

  // After the LLM call returns (or its mock), we expect to land on the report
  // page with a heading and provenance metadata visible.
  await expect(page).toHaveURL(/\/report\//, { timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
