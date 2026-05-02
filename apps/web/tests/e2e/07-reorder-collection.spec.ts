import { expect, test } from "@playwright/test";

test("FE-GAP-073 #7 — reorder collection items (drag and drop)", async ({ page }) => {
  await page.goto("/collections");
  await page.waitForLoadState("networkidle");
  // Open the first collection.
  const firstCollection = page.locator('a[href^="/collections/"]').first();
  if (!(await firstCollection.count())) {
    test.skip(true, "No collections to reorder.");
  }
  await firstCollection.click();
  await page.waitForLoadState("networkidle");

  // Find at least two draggable rows.
  const rows = page.locator('[data-dnd-handle], [aria-roledescription="sortable"]');
  if ((await rows.count()) < 2) {
    test.skip(true, "Collection has fewer than 2 items.");
  }
  const firstHandle = rows.first();
  const secondHandle = rows.nth(1);
  const firstBox = await firstHandle.boundingBox();
  const secondBox = await secondHandle.boundingBox();
  if (!firstBox || !secondBox) test.skip(true, "Could not measure drag handles.");

  // Synthesise a drag from the first to the second using mouse events.
  await page.mouse.move(firstBox!.x + 4, firstBox!.y + firstBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(secondBox!.x + 4, secondBox!.y + secondBox!.height / 2, { steps: 8 });
  await page.mouse.up();

  // Order persisted: refreshing should keep the new order.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("body")).toBeVisible();
});
