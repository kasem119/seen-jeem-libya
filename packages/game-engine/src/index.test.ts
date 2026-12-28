import { describe, expect, it } from "vitest";
import { GAME_DEFAULTS } from "./index";

describe("GAME_DEFAULTS", () => {
  it("matches the canonical Seen Jeem Libya game rules", () => {
    expect(GAME_DEFAULTS.answerSeconds).toBe(60);
    expect(GAME_DEFAULTS.stealSeconds).toBe(15);
    expect(GAME_DEFAULTS.callFriendBonusSeconds).toBe(30);
    expect(GAME_DEFAULTS.tiebreakerSeconds).toBe(30);
    expect(GAME_DEFAULTS.stealEnabled).toBe(true);
    expect(GAME_DEFAULTS.tierPoints).toEqual([200, 400, 600]);
    expect(GAME_DEFAULTS.categoriesPerMatch).toBe(6);
    expect(GAME_DEFAULTS.cellsPerCategory).toBe(6);
  });
});
