import { expect, test } from "@playwright/test";

test.describe("Ingest flow", () => {
  test("ingest endpoint accepts a GEO term and returns a task id", async ({
    request,
  }) => {
    const response = await request.post("/api/v1/datasets/ingest", {
      data: { source: "GEO", term: "alzheimer", max_results: 1 },
    });
    expect([202, 200]).toContain(response.status());
    const body = await response.json();
    expect(body).toMatchObject({ status: expect.any(String) });
    expect(body.task_id).toBeTruthy();
  });
});
