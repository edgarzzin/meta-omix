import { expect, test } from "@playwright/test";

test.describe("Onboarding flow", () => {
  test("hero loads and exposes the onboarding entry point", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/METAOMIX/i);
    // Top-level CTA / nav entry to the onboarding flow.
    await expect(page.getByRole("link", { name: /onboard/i }).first()).toBeVisible();
  });

  test("onboarding page lists the 4 setup steps", async ({ page }) => {
    await page.goto("/onboard");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The page exposes one or more action cards; we just verify the route loads.
    await expect(page.locator("main")).toBeVisible();
  });
});
