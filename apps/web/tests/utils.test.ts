import { describe, expect, it } from "vitest";

import {
  cn,
  formatNumber,
  formatRelativeTime,
  maskKey,
  scoreBand,
  truncate,
} from "@/lib/utils";

describe("cn()", () => {
  it("merges tailwind classes deduplicating conflicting tokens", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
  });

  it("supports conditional values and falsy filtering", () => {
    expect(cn("base", false && "skip", undefined, "kept")).toBe("base kept");
  });
});

describe("formatNumber()", () => {
  it("formats with default locale", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
  });
  it("respects locale override", () => {
    expect(formatNumber(1234, "de-DE")).toBe("1.234");
  });
});

describe("formatRelativeTime()", () => {
  it("returns a string for past dates", () => {
    const past = new Date(Date.now() - 60 * 60 * 1000);
    expect(formatRelativeTime(past)).toMatch(/hour/);
  });
  it("accepts ISO strings", () => {
    const iso = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(formatRelativeTime(iso)).toMatch(/min/);
  });
});

describe("scoreBand()", () => {
  it("returns 'high' for ≥75", () => {
    expect(scoreBand(80)).toBe("high");
    expect(scoreBand(75)).toBe("high");
  });
  it("returns 'mid' for 50–74", () => {
    expect(scoreBand(50)).toBe("mid");
    expect(scoreBand(74)).toBe("mid");
  });
  it("returns 'low' for <50", () => {
    expect(scoreBand(0)).toBe("low");
    expect(scoreBand(49)).toBe("low");
  });
  it("returns 'unknown' for null/undefined", () => {
    expect(scoreBand(null)).toBe("unknown");
    expect(scoreBand(undefined)).toBe("unknown");
  });
});

describe("truncate()", () => {
  it("returns the original string when shorter than the limit", () => {
    expect(truncate("hello", 10)).toBe("hello");
  });
  it("appends an ellipsis when truncating", () => {
    expect(truncate("hello world", 5)).toBe("hello…");
  });
});

describe("maskKey()", () => {
  it("masks short keys entirely", () => {
    expect(maskKey("short")).toBe("•••••");
  });
  it("preserves first 4 and last 4 of long keys", () => {
    const key = "sk-abcdef0123456789";
    const masked = maskKey(key);
    expect(masked.startsWith("sk-a")).toBe(true);
    expect(masked.endsWith("6789")).toBe(true);
    expect(masked).toContain("•");
  });
});
