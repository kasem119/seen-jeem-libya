import { describe, expect, it } from "vitest";
import { formatNumber } from "./format";

describe("formatNumber", () => {
  it("formats numbers using Western digits", () => {
    expect(formatNumber(600)).toBe("600");
    expect(formatNumber(1200)).toMatch(/^1\D?200$/);
  });
});
