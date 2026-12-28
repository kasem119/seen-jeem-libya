import { describe, expect, it } from "vitest";
import {
  CATEGORY_IDS,
  GAME_DEFAULTS,
  LIFELINE_TYPES,
  POINT_TIERS,
  err,
  ok,
} from "./index";

describe("@sjl/shared contracts", () => {
  it("exports canonical Seen Jeem Libya game defaults", () => {
    expect(GAME_DEFAULTS.answerSeconds).toBe(60);
    expect(GAME_DEFAULTS.stealSeconds).toBe(15);
    expect(GAME_DEFAULTS.callFriendBonusSeconds).toBe(30);
    expect(GAME_DEFAULTS.categoriesPerMatch).toBe(6);
    expect(GAME_DEFAULTS.totalBoardCells).toBe(36);
    expect(POINT_TIERS).toEqual([200, 400, 600]);
    expect(LIFELINE_TYPES).toEqual(["double", "callFriend", "twoAnswers"]);
    expect(CATEGORY_IDS).toHaveLength(10);
  });

  it("constructs typed Result values", () => {
    const success = ok(42);
    const failure = err("INVALID_PHASE");
    expect(success).toEqual({ ok: true, value: 42 });
    expect(failure).toEqual({ ok: false, error: "INVALID_PHASE" });
  });
});
