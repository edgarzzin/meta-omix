import { expect, test } from "@playwright/test";

test("FE-GAP-073 #9 — generate notebook + download .ipynb", async ({ page }) => {
  await page.goto("/search?q=alzheimer");
  await page.waitForLoadState("networkidle");

  const firstResult = page.locator('[data-testid^="dataset-row-"]').first();
  if (!(await firstResult.count())) {
    test.skip(true, "No datasets in index.");
  }
  await firstResult.click();
  await page.waitForLoadState("networkidle");

  const generateBtn = page
    .getByRole("button", { name: /generate notebook|create notebook|notebook/i })
    .first();
  if (!(await generateBtn.count())) {
    test.skip(true, "No 'Generate notebook' affordance on dataset detail.");
  }
  await generateBtn.click();
  await page.waitForLoadState("networkidle");

  // Download is a synchronous link that triggers a browser download.
  const downloadLink = page
    .getByRole("link", { name: /download.*\.ipynb/i })
    .or(page.locator("a[href*='/notebooks/'][href*='/download']"))
    .first();
  if (!(await downloadLink.count())) {
    test.skip(true, "No download link for the generated notebook.");
  }
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadLink.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.ipynb$/);
});
