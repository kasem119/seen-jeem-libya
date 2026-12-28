import { describe, expect, it } from "vitest";
import {
  adminAuditLog,
  adminUsers,
  categories,
  media,
  packs,
  questionSources,
  questions,
} from "./schema";

describe("@sjl/db schema", () => {
  it("exposes all core Phase 1 tables", () => {
    expect(packs).toBeDefined();
    expect(media).toBeDefined();
    expect(categories).toBeDefined();
    expect(questions).toBeDefined();
    expect(questionSources).toBeDefined();
    expect(adminUsers).toBeDefined();
    expect(adminAuditLog).toBeDefined();
  });
});
