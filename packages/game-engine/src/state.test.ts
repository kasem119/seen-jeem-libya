import { describe, expect, it } from "vitest";
import {
  GAME_DEFAULTS,
  POINT_TIERS,
  buildBoardFromPool,
  canUseLifeline,
  createDefaultSettings,
  createInitialMatchState,
  createTeam,
  getActiveTeam,
  getEffectiveQuestionSeconds,
  getOpposingTeam,
  getRemainingCellsCount,
  otherTeam,
  reduceMatchState,
  selectTieBreakerQuestion,
  type BoardColumn,
  type CategoryPoolInput,
  type EngineError,
  type MatchQuestion,
  type MatchState,
  type PointTier,
  type Result,
} from "./index";

function makeQuestion(
  categoryId: string,
  tier: PointTier,
  index: number,
): MatchQuestion {
  return {
    id: `${categoryId}-${tier}-000${index}`,
    categoryId,
    tier,
    type: "open",
    promptText: `سؤال ${categoryId} فئة ${tier} رقم ${index}؟`,
    mediaUrl: null,
    mediaAltAr: null,
    answerText: `إجابة ${index}`,
    acceptableAnswers: [],
    explanation: null,
    options: null,
    language: "ar-LY",
  };
}

function makeCategoryPool(
  categoryId: string,
  perTierCount = 3,
  coverMediaUrl: string | null = null,
): CategoryPoolInput {
  const questions: MatchQuestion[] = [];
  for (const tier of POINT_TIERS) {
    for (let i = 1; i <= perTierCount; i += 1) {
      questions.push(makeQuestion(categoryId, tier, i));
    }
  }
  return {
    categoryId,
    nameAr: `تصنيف ${categoryId}`,
    coverMediaUrl,
    questions,
  };
}

function makeSixCategories(perTierCount = 3): CategoryPoolInput[] {
  return [
    makeCategoryPool("lib-history", perTierCount, "/media/history.webp"),
    makeCategoryPool("lib-geography", perTierCount),
    makeCategoryPool("football", perTierCount),
    makeCategoryPool("lib-proverbs", perTierCount),
    makeCategoryPool("lib-cuisine", perTierCount),
    makeCategoryPool("general", perTierCount),
  ];
}

function unwrapOk<T>(result: Result<T, EngineError>): T {
  if (!result.ok) {
    throw new Error(
      `Expected ok result, got ${result.error.code}: ${result.error.message}`,
    );
  }
  return result.value;
}

function unwrapErr<T>(result: Result<T, EngineError>): EngineError {
  if (result.ok) {
    throw new Error("Expected err result, got ok");
  }
  return result.error;
}

function createReadyBoardState(): {
  state: MatchState;
  board: readonly BoardColumn[];
} {
  const categories = makeSixCategories(3);
  const board = unwrapOk(
    buildBoardFromPool({
      categories,
      seed: "ready-board-seed",
    }),
  );

  let state = createInitialMatchState("match-selectors");
  state = unwrapOk(
    reduceMatchState(state, {
      type: "START_MATCH",
      matchId: "match-selectors",
      teamA: { name: "طرابلس", color: "turquoise" },
      teamB: { name: "بنغازي", color: "amber" },
      starterTeam: "A",
    }),
  );

  for (let i = 0; i < categories.length; i += 1) {
    const cat = categories[i];
    if (!cat) {
      throw new Error("Missing category");
    }
    state = unwrapOk(
      reduceMatchState(
        state,
        i === 5
          ? { type: "PICK_CATEGORY", categoryId: cat.categoryId, board }
          : { type: "PICK_CATEGORY", categoryId: cat.categoryId },
      ),
    );
  }

  return { state, board };
}

describe("state helpers", () => {
  it("otherTeam alternates strictly between A and B", () => {
    expect(otherTeam("A")).toBe("B");
    expect(otherTeam("B")).toBe("A");
  });

  it("createDefaultSettings returns canonical defaults and respects all overrides", () => {
    const defaults = createDefaultSettings();
    expect(defaults).toEqual({
      answerSeconds: GAME_DEFAULTS.answerSeconds,
      stealSeconds: GAME_DEFAULTS.stealSeconds,
      callFriendBonusSeconds: GAME_DEFAULTS.callFriendBonusSeconds,
      tiebreakerSeconds: GAME_DEFAULTS.tiebreakerSeconds,
      stealEnabled: true,
      sfxEnabled: true,
      reducedMotion: false,
    });

    const custom = createDefaultSettings({
      answerSeconds: 45,
      stealSeconds: 10,
      callFriendBonusSeconds: 20,
      tiebreakerSeconds: 25,
      stealEnabled: false,
      sfxEnabled: false,
      reducedMotion: true,
    });
    expect(custom).toEqual({
      answerSeconds: 45,
      stealSeconds: 10,
      callFriendBonusSeconds: 20,
      tiebreakerSeconds: 25,
      stealEnabled: false,
      sfxEnabled: false,
      reducedMotion: true,
    });
  });

  it("createTeam initializes score to 0 and all 3 lifelines available", () => {
    const team = createTeam("A", "فرسان الصحراء", "emerald");
    expect(team).toEqual({
      id: "A",
      name: "فرسان الصحراء",
      color: "emerald",
      score: 0,
      lifelines: {
        double: true,
        callFriend: true,
        twoAnswers: true,
      },
    });
  });

  it("createInitialMatchState sets up clean match defaults and accepts overrides", () => {
    const initial = createInitialMatchState();
    expect(initial.matchId).toBe("match-init");
    expect(initial.phase).toBe("setup");
    expect(initial.activeTeam).toBe("A");
    expect(initial.board).toEqual([]);
    expect(initial.activeCell).toBeNull();
    expect(initial.tieBreaker).toBeNull();
    expect(initial.winner).toBeNull();
    expect(initial.playedCount).toBe(0);
    expect(initial.history).toEqual([]);
    expect(initial.teams.A.score).toBe(0);
    expect(initial.teams.B.score).toBe(0);

    const overridden = createInitialMatchState("custom-id", {
      stealEnabled: false,
      answerSeconds: 90,
    });
    expect(overridden.matchId).toBe("custom-id");
    expect(overridden.settings.stealEnabled).toBe(false);
    expect(overridden.settings.answerSeconds).toBe(90);
  });
});

describe("buildBoardFromPool", () => {
  it("rejects category counts other than 6", () => {
    const tooFew = buildBoardFromPool({
      categories: makeSixCategories(2).slice(0, 5),
      seed: 123,
    });
    expect(unwrapErr(tooFew).code).toBe("MISSING_BOARD");

    const tooMany = buildBoardFromPool({
      categories: [...makeSixCategories(2), makeCategoryPool("islamic", 2)],
      seed: 123,
    });
    expect(unwrapErr(tooMany).code).toBe("MISSING_BOARD");
  });

  it("rejects when any category lacks at least 2 questions for a point tier", () => {
    for (const deficientTier of POINT_TIERS) {
      const categories = makeSixCategories(2);
      const first = categories[0];
      if (!first) {
        throw new Error("Missing first category");
      }
      categories[0] = {
        ...first,
        questions: first.questions.filter(
          (q) => !(q.tier === deficientTier && q.id.endsWith("2")),
        ),
      };

      const res = buildBoardFromPool({
        categories,
        seed: "tier-check",
      });
      const error = unwrapErr(res);
      expect(error.code).toBe("MISSING_BOARD");
      expect(error.message).toContain(String(deficientTier));
    }
  });

  it("builds a deterministic 6x6 board with string or numeric seeds", () => {
    const categories = makeSixCategories(5);

    const boardStr1 = unwrapOk(
      buildBoardFromPool({ categories, seed: "libya-2026" }),
    );
    const boardStr2 = unwrapOk(
      buildBoardFromPool({ categories, seed: "libya-2026" }),
    );
    expect(boardStr1).toEqual(boardStr2);

    const boardNum1 = unwrapOk(buildBoardFromPool({ categories, seed: 98765 }));
    const boardNum2 = unwrapOk(buildBoardFromPool({ categories, seed: 98765 }));
    expect(boardNum1).toEqual(boardNum2);

    const boardEmptySeed = unwrapOk(
      buildBoardFromPool({ categories, seed: "" }),
    );
    expect(boardEmptySeed).toHaveLength(6);

    // Different seeds pick a different question arrangement from a 5-per-tier pool
    const idsStr = boardStr1.flatMap((c) =>
      c.cells.map((cell) => cell.question.id),
    );
    const idsNum = boardNum1.flatMap((c) =>
      c.cells.map((cell) => cell.question.id),
    );
    expect(idsStr).not.toEqual(idsNum);

    // Verify 6 columns x 6 cells ordered [200, 200, 400, 400, 600, 600]
    expect(boardStr1).toHaveLength(6);
    expect(boardStr1[0]?.coverMediaUrl).toBe("/media/history.webp");
    expect(boardStr1[1]?.coverMediaUrl).toBeNull();

    for (const col of boardStr1) {
      expect(col.cells).toHaveLength(6);
      expect(col.cells.map((c) => c.tier)).toEqual([
        200, 200, 400, 400, 600, 600,
      ]);
      expect(col.cells.map((c) => c.slotIndex)).toEqual([0, 1, 0, 1, 0, 1]);
      const colQuestionIds = col.cells.map((c) => c.question.id);
      expect(new Set(colQuestionIds).size).toBe(6);
      for (const cell of col.cells) {
        expect(cell.cellId).toBe(
          `${col.categoryId}:${cell.tier}:${cell.slotIndex}`,
        );
        expect(cell.isPlayed).toBe(false);
        expect(cell.awardedTo).toBeNull();
        expect(cell.awardedPoints).toBe(0);
        expect(cell.usedLifeline).toBeNull();
      }
    }
  });

  it("prioritizes unseen questions and falls back to played questions only when unseen are exhausted", () => {
    const categories = makeSixCategories(4);
    // For lib-history tier 200: 4 questions (1, 2, 3, 4). Mark 1 and 2 as played -> must pick 3 and 4!
    // For lib-history tier 400: mark 1, 2, 3 as played (only 4 is unseen) -> must pick 4 plus one of [1, 2, 3]!
    // For lib-history tier 600: mark ALL 1, 2, 3, 4 as played -> falls back cleanly to 2 played questions!
    const playedQuestionIds = [
      "lib-history-200-0001",
      "lib-history-200-0002",
      "lib-history-400-0001",
      "lib-history-400-0002",
      "lib-history-400-0003",
      "lib-history-600-0001",
      "lib-history-600-0002",
      "lib-history-600-0003",
      "lib-history-600-0004",
    ];

    const board = unwrapOk(
      buildBoardFromPool({
        categories,
        playedQuestionIds,
        seed: "unseen-priority-seed",
      }),
    );

    const historyCol = board.find((c) => c.categoryId === "lib-history");
    expect(historyCol).toBeDefined();
    const cells = historyCol?.cells ?? [];

    const tier200Ids = cells
      .filter((c) => c.tier === 200)
      .map((c) => c.question.id)
      .sort();
    expect(tier200Ids).toEqual([
      "lib-history-200-0003",
      "lib-history-200-0004",
    ]);

    const tier400Cells = cells.filter((c) => c.tier === 400);
    // Slot 0 comes from unseen (only 0004 is unseen), slot 1 falls back to seen
    expect(tier400Cells[0]?.question.id).toBe("lib-history-400-0004");
    expect([
      "lib-history-400-0001",
      "lib-history-400-0002",
      "lib-history-400-0003",
    ]).toContain(tier400Cells[1]?.question.id);

    const tier600Ids = cells
      .filter((c) => c.tier === 600)
      .map((c) => c.question.id);
    expect(tier600Ids).toHaveLength(2);
    expect(new Set(tier600Ids).size).toBe(2);
  });
});

describe("selectors", () => {
  it("getActiveTeam and getOpposingTeam reflect the current activeTeam", () => {
    const { state } = createReadyBoardState();
    expect(getActiveTeam(state).id).toBe("A");
    expect(getActiveTeam(state).name).toBe("طرابلس");
    expect(getOpposingTeam(state).id).toBe("B");
    expect(getOpposingTeam(state).name).toBe("بنغازي");

    const flipped: MatchState = { ...state, activeTeam: "B" };
    expect(getActiveTeam(flipped).id).toBe("B");
    expect(getOpposingTeam(flipped).id).toBe("A");
  });

  it("getEffectiveQuestionSeconds includes callFriend bonus seconds when active", () => {
    const { state } = createReadyBoardState();
    // No activeCell -> base answerSeconds
    expect(getEffectiveQuestionSeconds(state)).toBe(60);

    const selected = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(getEffectiveQuestionSeconds(selected)).toBe(60);

    const active = unwrapOk(
      reduceMatchState(selected, { type: "SHOW_QUESTION" }),
    );
    const withFriend = unwrapOk(
      reduceMatchState(active, {
        type: "USE_LIFELINE",
        lifeline: "callFriend",
      }),
    );
    expect(getEffectiveQuestionSeconds(withFriend)).toBe(90);
  });

  it("getRemainingCellsCount counts unplayed cells accurately across match progress", () => {
    expect(getRemainingCellsCount(createInitialMatchState())).toBe(0);

    const { state } = createReadyBoardState();
    expect(getRemainingCellsCount(state)).toBe(36);

    let next = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    next = unwrapOk(reduceMatchState(next, { type: "SHOW_QUESTION" }));
    next = unwrapOk(reduceMatchState(next, { type: "REVEAL_ANSWER" }));
    next = unwrapOk(reduceMatchState(next, { type: "AWARD", to: "A" }));

    expect(getRemainingCellsCount(next)).toBe(35);
  });

  it("canUseLifeline enforces phase, activeCell, per-question limit, and per-match availability", () => {
    const { state } = createReadyBoardState();
    // Board phase (no active cell)
    expect(canUseLifeline(state, "double")).toBe(false);
    expect(canUseLifeline(state, "callFriend")).toBe(false);
    expect(canUseLifeline(state, "twoAnswers")).toBe(false);

    // cellSelected phase: only double is allowed
    const cellSelected = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(canUseLifeline(cellSelected, "double")).toBe(true);
    expect(canUseLifeline(cellSelected, "callFriend")).toBe(false);
    expect(canUseLifeline(cellSelected, "twoAnswers")).toBe(false);

    // Once double is activated on this cell, no other lifeline can be used on this question
    const doubled = unwrapOk(
      reduceMatchState(cellSelected, {
        type: "USE_LIFELINE",
        lifeline: "double",
      }),
    );
    expect(canUseLifeline(doubled, "double")).toBe(false);
    const doubledQuestion = unwrapOk(
      reduceMatchState(doubled, { type: "SHOW_QUESTION" }),
    );
    expect(canUseLifeline(doubledQuestion, "callFriend")).toBe(false);
    expect(canUseLifeline(doubledQuestion, "twoAnswers")).toBe(false);

    // Fresh question without double: in questionActive, callFriend & twoAnswers are allowed, double is not
    const questionActive = unwrapOk(
      reduceMatchState(cellSelected, { type: "SHOW_QUESTION" }),
    );
    expect(canUseLifeline(questionActive, "double")).toBe(false);
    expect(canUseLifeline(questionActive, "callFriend")).toBe(true);
    expect(canUseLifeline(questionActive, "twoAnswers")).toBe(true);

    // Steal phase: lifelines disallowed
    const stealActive = unwrapOk(
      reduceMatchState(questionActive, { type: "START_STEAL" }),
    );
    expect(canUseLifeline(stealActive, "callFriend")).toBe(false);
    expect(canUseLifeline(stealActive, "twoAnswers")).toBe(false);

    // Team already consumed callFriend earlier in the match
    const exhaustedFriendState: MatchState = {
      ...questionActive,
      teams: {
        ...questionActive.teams,
        A: {
          ...questionActive.teams.A,
          lifelines: {
            ...questionActive.teams.A.lifelines,
            callFriend: false,
          },
        },
      },
    };
    expect(canUseLifeline(exhaustedFriendState, "callFriend")).toBe(false);
    expect(canUseLifeline(exhaustedFriendState, "twoAnswers")).toBe(true);
  });

  it("selectTieBreakerQuestion prefers 400-tier from unused categories, falls back to unused 400-tier, or returns null", () => {
    const { state, board } = createReadyBoardState();
    const onBoard400 = board[0]?.cells.find((c) => c.tier === 400)?.question;
    if (!onBoard400) {
      throw new Error("Expected 400-tier question on board");
    }

    const unusedCat200 = makeQuestion("islamic", 200, 1);
    const unusedCat600 = makeQuestion("islamic", 600, 1);
    const unusedCat400 = makeQuestion("islamic", 400, 1);
    const usedCatReserve400 = makeQuestion("lib-history", 400, 99);

    // 1. Prefers 400-tier from category NOT drafted in current match
    const picked1 = selectTieBreakerQuestion(state, [
      onBoard400,
      unusedCat200,
      unusedCat600,
      usedCatReserve400,
      unusedCat400,
    ]);
    expect(picked1?.id).toBe(unusedCat400.id);

    // 2. Excludes questions passed in usedTieBreakerIds and falls back to unused 400-tier in a drafted category
    const picked2 = selectTieBreakerQuestion(
      state,
      [onBoard400, unusedCat200, usedCatReserve400, unusedCat400],
      [unusedCat400.id],
    );
    expect(picked2?.id).toBe(usedCatReserve400.id);

    // 3. Returns null if all 400-tier questions were either on the board or already used in tie-breaker rounds
    const picked3 = selectTieBreakerQuestion(
      state,
      [onBoard400, unusedCat200, usedCatReserve400, unusedCat400],
      [unusedCat400.id, usedCatReserve400.id],
    );
    expect(picked3).toBeNull();
  });
});
