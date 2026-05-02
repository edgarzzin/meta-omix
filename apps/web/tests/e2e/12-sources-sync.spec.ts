import { expect, test } from "@playwright/test";

test("FE-GAP-073 #12 — trigger sync from the Sources page", async ({ page }) => {
  await page.goto("/sources");
  await page.waitForLoadState("networkidle");

  // Pick the first row and trigger Sync. The mutation enqueues a Celery job
  // which we verify by watching for a 202 response from /api/v1/datasets/ingest.
  const responsePromise = page.waitForResponse(
    (res) => res.url().includes("/api/v1/datasets/ingest") && res.request().method() === "POST",
    { timeout: 15_000 },
  );
  const syncButton = page.getByRole("button", { name: /^sync$/i }).first();
  if (!(await syncButton.count())) {
    test.skip(true, "Sources page has no Sync buttons.");
  }
  await syncButton.click();
  const res = await responsePromise;
  expect([200, 202]).toContain(res.status());
});
