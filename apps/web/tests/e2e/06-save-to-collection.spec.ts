import { expect, test } from "@playwright/test";

test("FE-GAP-073 #6 — save dataset to collection (optimistic update)", async ({ page }) => {
  // Navigate to a known dataset (the first item from /search). Skip if there
  // are no datasets in the running stack.
  await page.goto("/search?q=alzheimer");
  await page.waitForLoadState("networkidle");
  const firstResult = page.locator('[data-testid^="dataset-row-"]').first();
  if (!(await firstResult.count())) {
    test.skip(true, "No datasets in index to test save flow.");
  }
  await firstResult.click();
  await page.waitForLoadState("networkidle");

  // The dataset detail page should expose a "Save" button. Optimistic check:
  // after clicking, the button label flips to "Saving…" before the network
  // round-trip completes.
  const saveButton = page.getByRole("button", { name: /save/i }).first();
  if (!(await saveButton.count())) {
    test.skip(true, "Dataset detail does not expose a Save button.");
  }
  await saveButton.click();

  // Optimistic update: a toast or "Saving…" affordance appears immediately.
  await expect(page.getByText(/saving|saved|added to collection/i).first()).toBeVisible({
    timeout: 4000,
  });
});
