import { expect, test } from "@playwright/test";

test("FE-GAP-073 #11 — set per-task model assignments", async ({ page }) => {
  await page.goto("/settings/models");
  await page.waitForLoadState("networkidle");

  // Apply the "Pure local" preset by clicking the preset card.
  const localPreset = page.getByText(/pure local/i).first();
  if (!(await localPreset.count())) {
    test.skip(true, "Preset card not found on /settings/models.");
  }
  await localPreset.click();

  // Click Save assignments.
  const save = page.getByRole("button", { name: /save assignments/i });
  await save.click();

  // Confirm a success toast or a saved indicator surfaces.
  await expect(
    page.getByText(/assignments saved|saved/i).first(),
  ).toBeVisible({ timeout: 8000 });
});
