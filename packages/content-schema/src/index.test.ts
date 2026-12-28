import { describe, expect, it } from "vitest";
import { CATEGORY_IDS, categoryIdSchema } from "./index";

describe("CATEGORY_IDS", () => {
  it("contains 10 unique launch category slugs", () => {
    expect(CATEGORY_IDS).toHaveLength(10);
    expect(new Set(CATEGORY_IDS).size).toBe(10);
  });

  it("validates known category slugs and rejects unknown ones", () => {
    expect(categoryIdSchema.safeParse("lib-history").success).toBe(true);
    expect(categoryIdSchema.safeParse("foo").success).toBe(false);
  });
});
