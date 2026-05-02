import { expect, test } from "@playwright/test";

test.describe("BYOK CRUD via API", () => {
  test("provider listing is queryable and master-password status is reachable", async ({ request }) => {
    const r1 = await request.get("/api/v1/settings/providers");
    expect(r1.ok()).toBeTruthy();
    const list = await r1.json();
    expect(Array.isArray(list.providers)).toBe(true);

    const r2 = await request.get("/api/v1/settings/master-password");
    expect(r2.ok()).toBeTruthy();
    const mp = await r2.json();
    expect(mp).toHaveProperty("is_ready");
  });

  test("audit endpoint returns a list", async ({ request }) => {
    const r = await request.get("/api/v1/settings/audit?event_prefix=secret.");
    expect(r.ok()).toBeTruthy();
    const list = await r.json();
    expect(Array.isArray(list)).toBe(true);
  });
});
