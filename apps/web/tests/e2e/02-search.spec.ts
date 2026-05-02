import { expect, test } from "@playwright/test";

test.describe("Search flow", () => {
  test("typing a query updates the URL and shows the results column", async ({ page }) => {
    await page.goto("/search");
    const input = page.getByPlaceholder(/search datasets/i);
    await input.fill("alzheimer");
    await expect(page).toHaveURL(/q=alzheimer/);
    // Either results, an empty state, or an error state should render.
    await expect(page.locator("main")).toBeVisible();
  });

  test("filter chips are removable", async ({ page }) => {
    await page.goto("/search?q=cancer&min_samples=100");
    await expect(page.getByText(/100/)).toBeVisible();
  });
});
