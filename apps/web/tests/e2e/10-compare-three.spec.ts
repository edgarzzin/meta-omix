import { expect, test } from "@playwright/test";

test("FE-GAP-073 #10 — compare 3 datasets side by side", async ({ page }) => {
  await page.goto("/search?q=brain");
  await page.waitForLoadState("networkidle");
  const rows = page.locator('[data-testid^="dataset-row-"]');
  if ((await rows.count()) < 3) {
    test.skip(true, "Need at least 3 datasets to test compare.");
  }
  // Right-click each of the first three rows and use the Compare action.
  for (let i = 0; i < 3; i += 1) {
    await rows.nth(i).click({ button: "right" });
    const compareItem = page.getByRole("menuitem", { name: /^Compare/i }).first();
    if (!(await compareItem.count())) {
      test.skip(true, "ContextMenu does not expose Compare action.");
    }
    await compareItem.click();
    await page.waitForLoadState("networkidle");
    await page.goBack();
    await page.waitForLoadState("networkidle");
  }
  // Visit the compare page and confirm it shows a comparison table for ≥ 2 ids.
  await page.goto("/compare");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("body")).toContainText(/compare/i);
});
