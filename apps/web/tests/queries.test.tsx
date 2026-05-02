import { describe, expect, it } from "vitest";

import { queryKeys } from "@/lib/queries";

describe("queryKeys", () => {
  it("produces stable keys", () => {
    expect(queryKeys.systemStatus).toEqual(["system", "status"]);
    expect(queryKeys.onboarding).toEqual(["system", "onboarding"]);
    expect(queryKeys.recommendedModels).toEqual(["ollama", "recommended"]);
    expect(queryKeys.installedModels).toEqual(["ollama", "models"]);
    expect(queryKeys.datasetStats).toEqual(["datasets", "stats"]);
    expect(queryKeys.providers).toEqual(["settings", "providers"]);
  });

  it("derives parameterised keys", () => {
    expect(queryKeys.datasets(2, 50)).toEqual(["datasets", 2, 50]);
    expect(queryKeys.task("abc")).toEqual(["task", "abc"]);
    expect(queryKeys.task(null)).toEqual(["task", null]);
    expect(queryKeys.search({ q: "x" })).toEqual(["search", { q: "x" }]);
  });
});
