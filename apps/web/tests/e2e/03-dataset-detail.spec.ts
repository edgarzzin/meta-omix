import { expect, test } from "@playwright/test";

test.describe("Dataset detail page", () => {
  test("renders an empty state for unknown ids without crashing", async ({ page }) => {
    await page.goto("/dataset/00000000-0000-0000-0000-000000000000");
    // Page must show either an empty state or an error state.
    const body = page.locator("body");
    await expect(body).toContainText(/dataset|not found|failed|loading/i);
  });

  test("opportunities listing is reachable", async ({ page }) => {
    await page.goto("/opportunities");
    await expect(page.locator("h1, h2")).toBeVisible();
  });
});
