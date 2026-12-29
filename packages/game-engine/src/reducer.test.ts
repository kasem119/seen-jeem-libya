import { describe, expect, it } from "vitest";
import {
  POINT_TIERS,
  buildBoardFromPool,
  createInitialMatchState,
  getEffectiveQuestionSeconds,
  getRemainingCellsCount,
  reduceMatchState,
  type BoardColumn,
  type CategoryPoolInput,
  type EngineError,
  type GameAction,
  type LifelineType,
  type MatchQuestion,
  type MatchSettings,
  type MatchState,
  type PointTier,
  type Result,
  type TeamId,
} from "./index";

const SIX_CATEGORIES = [
  "lib-history",
  "lib-geography",
  "football",
  "lib-proverbs",
  "lib-cuisine",
  "general",
] as const;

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
    promptText: `سؤال ${categoryId} (${tier}) #${index}`,
    mediaUrl: null,
    mediaAltAr: null,
    answerText: `جواب ${categoryId} #${index}`,
    acceptableAnswers: [],
    explanation: "توضيح مختصر للإجابة",
    options: null,
    language: "ar-LY",
  };
}

function makePools(perTier = 2): CategoryPoolInput[] {
  return SIX_CATEGORIES.map((categoryId) => {
    const questions: MatchQuestion[] = [];
    for (const tier of POINT_TIERS) {
      for (let i = 1; i <= perTier; i += 1) {
        questions.push(makeQuestion(categoryId, tier, i));
      }
    }
    return {
      categoryId,
      nameAr: `فئة ${categoryId}`,
      coverMediaUrl: null,
      questions,
    };
  });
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
    throw new Error("Expected error result, got ok");
  }
  return result.error;
}

function buildStandardBoard(
  seed: string | number = 42,
): readonly BoardColumn[] {
  return unwrapOk(
    buildBoardFromPool({
      categories: makePools(3),
      seed,
    }),
  );
}

function setupBoardMatch(options?: {
  starterTeam?: TeamId;
  settings?: Partial<MatchSettings>;
  seed?: string | number;
}): MatchState {
  const starterTeam = options?.starterTeam ?? "A";
  const board = buildStandardBoard(options?.seed ?? 42);
  let state = createInitialMatchState("match-1");

  const startAction: GameAction = options?.settings
    ? {
        type: "START_MATCH",
        matchId: "match-1",
        teamA: { name: "النسور", color: "turquoise" },
        teamB: { name: "الصقور", color: "amber" },
        starterTeam,
        settings: options.settings,
      }
    : {
        type: "START_MATCH",
        matchId: "match-1",
        teamA: { name: "النسور", color: "turquoise" },
        teamB: { name: "الصقور", color: "amber" },
        starterTeam,
      };

  state = unwrapOk(reduceMatchState(state, startAction));

  for (let i = 0; i < SIX_CATEGORIES.length; i += 1) {
    const categoryId = SIX_CATEGORIES[i];
    if (!categoryId) {
      throw new Error("Missing category ID");
    }
    state = unwrapOk(
      reduceMatchState(
        state,
        i === 5
          ? { type: "PICK_CATEGORY", categoryId, board }
          : { type: "PICK_CATEGORY", categoryId },
      ),
    );
  }

  return state;
}

function playSimpleCell(
  state: MatchState,
  cellId: string,
  awardTo: TeamId | "none",
): MatchState {
  let next = unwrapOk(reduceMatchState(state, { type: "SELECT_CELL", cellId }));
  next = unwrapOk(reduceMatchState(next, { type: "SHOW_QUESTION" }));
  next = unwrapOk(reduceMatchState(next, { type: "REVEAL_ANSWER" }));
  next = unwrapOk(reduceMatchState(next, { type: "AWARD", to: awardTo }));
  return next;
}

describe("reduceMatchState — START_MATCH & PICK_CATEGORY", () => {
  it("starts a match from setup and rejects START_MATCH in any other phase", () => {
    const initial = createInitialMatchState();
    const started = unwrapOk(
      reduceMatchState(initial, {
        type: "START_MATCH",
        matchId: "match-abc",
        teamA: { name: "فريق أ", color: "cobalt" },
        teamB: { name: "فريق ب", color: "coral" },
        starterTeam: "B",
        settings: { answerSeconds: 45, stealEnabled: false },
      }),
    );

    expect(started.phase).toBe("categoryDraft");
    expect(started.matchId).toBe("match-abc");
    expect(started.activeTeam).toBe("B");
    expect(started.draft).toEqual({
      starterTeam: "B",
      currentDrafter: "B",
      pickedCategoryIds: [],
    });
    expect(started.teams.A.name).toBe("فريق أ");
    expect(started.teams.A.color).toBe("cobalt");
    expect(started.teams.B.name).toBe("فريق ب");
    expect(started.teams.B.color).toBe("coral");
    expect(started.settings.answerSeconds).toBe(45);
    expect(started.settings.stealEnabled).toBe(false);

    // Reject START_MATCH once already in categoryDraft
    const secondStart = reduceMatchState(started, {
      type: "START_MATCH",
      matchId: "match-xyz",
      teamA: { name: "أ", color: "turquoise" },
      teamB: { name: "ب", color: "amber" },
      starterTeam: "A",
    });
    expect(unwrapErr(secondStart).code).toBe("INVALID_PHASE");
  });

  it("alternates category draft A, B, A, B, A, B, rejects duplicates, validates 6th-pick board, and enters board phase", () => {
    const initial = createInitialMatchState();
    // Reject PICK_CATEGORY in setup phase
    expect(
      unwrapErr(
        reduceMatchState(initial, {
          type: "PICK_CATEGORY",
          categoryId: "lib-history",
        }),
      ).code,
    ).toBe("INVALID_PHASE");

    let state = unwrapOk(
      reduceMatchState(initial, {
        type: "START_MATCH",
        matchId: "draft-test",
        teamA: { name: "طرابلس", color: "turquoise" },
        teamB: { name: "بنغازي", color: "amber" },
        starterTeam: "A",
      }),
    );

    const expectedDrafters: TeamId[] = ["A", "B", "A", "B", "A", "B"];

    for (let i = 0; i < 5; i += 1) {
      expect(state.draft.currentDrafter).toBe(expectedDrafters[i]);
      const catId = SIX_CATEGORIES[i];
      if (!catId) {
        throw new Error("Missing catId");
      }
      state = unwrapOk(
        reduceMatchState(state, { type: "PICK_CATEGORY", categoryId: catId }),
      );
      expect(state.phase).toBe("categoryDraft");
    }

    // Duplicate category rejection
    const dupRes = reduceMatchState(state, {
      type: "PICK_CATEGORY",
      categoryId: "lib-history",
    });
    expect(unwrapErr(dupRes).code).toBe("DUPLICATE_CATEGORY");

    // 6th drafter must be B
    expect(state.draft.currentDrafter).toBe(expectedDrafters[5]);

    // 6th pick missing board -> MISSING_BOARD
    const missingBoardRes = reduceMatchState(state, {
      type: "PICK_CATEGORY",
      categoryId: "general",
    });
    expect(unwrapErr(missingBoardRes).code).toBe("MISSING_BOARD");

    // 6th pick with wrong column count -> MISSING_BOARD
    const validBoard = buildStandardBoard();
    const fiveColBoard = validBoard.slice(0, 5);
    expect(
      unwrapErr(
        reduceMatchState(state, {
          type: "PICK_CATEGORY",
          categoryId: "general",
          board: fiveColBoard,
        }),
      ).code,
    ).toBe("MISSING_BOARD");

    // 6th pick with wrong cell count in a column -> MISSING_BOARD
    const brokenCellsBoard = validBoard.map((col, idx) =>
      idx === 0 ? { ...col, cells: col.cells.slice(0, 5) } : col,
    );
    expect(
      unwrapErr(
        reduceMatchState(state, {
          type: "PICK_CATEGORY",
          categoryId: "general",
          board: brokenCellsBoard,
        }),
      ).code,
    ).toBe("MISSING_BOARD");

    // Valid 6th pick transitions to board and sets activeTeam to starterTeam ("A")
    const boardState = unwrapOk(
      reduceMatchState(state, {
        type: "PICK_CATEGORY",
        categoryId: "general",
        board: validBoard,
      }),
    );
    expect(boardState.phase).toBe("board");
    expect(boardState.activeTeam).toBe("A");
    expect(boardState.draft.pickedCategoryIds).toEqual([...SIX_CATEGORIES]);
    expect(boardState.board).toHaveLength(6);

    // Defensive check: if categoryDraft state already has 6 picked categories, rejects with DRAFT_COMPLETE
    const syntheticCompleteDraft: MatchState = {
      ...boardState,
      phase: "categoryDraft",
    };
    expect(
      unwrapErr(
        reduceMatchState(syntheticCompleteDraft, {
          type: "PICK_CATEGORY",
          categoryId: "islamic",
        }),
      ).code,
    ).toBe("DRAFT_COMPLETE");
  });
});

describe("reduceMatchState — SELECT_CELL & USE_LIFELINE", () => {
  it("validates SELECT_CELL phase, cell existence, and unplayed invariant", () => {
    const setupState = createInitialMatchState();
    expect(
      unwrapErr(
        reduceMatchState(setupState, {
          type: "SELECT_CELL",
          cellId: "lib-history:200:0",
        }),
      ).code,
    ).toBe("INVALID_PHASE");

    const boardState = setupBoardMatch();

    // Unknown cell ID
    expect(
      unwrapErr(
        reduceMatchState(boardState, {
          type: "SELECT_CELL",
          cellId: "nonexistent:200:0",
        }),
      ).code,
    ).toBe("CELL_NOT_FOUND");

    // Valid selection
    const selected = unwrapOk(
      reduceMatchState(boardState, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(selected.phase).toBe("cellSelected");
    expect(selected.activeCell).toMatchObject({
      cellId: "lib-history:200:0",
      categoryId: "lib-history",
      tier: 200,
      activeLifeline: null,
      bonusSecondsAdded: 0,
      attemptsAllowed: 1,
    });

    // Once played, selecting the same cell again must fail with CELL_ALREADY_PLAYED
    const afterPlay = playSimpleCell(boardState, "lib-history:200:0", "A");
    expect(
      unwrapErr(
        reduceMatchState(afterPlay, {
          type: "SELECT_CELL",
          cellId: "lib-history:200:0",
        }),
      ).code,
    ).toBe("CELL_ALREADY_PLAYED");
  });

  it("enforces all lifeline rules: double only in cellSelected, callFriend/twoAnswers only in questionActive, max 1 per question, max 1 per match", () => {
    const boardState = setupBoardMatch();

    // Cannot use lifeline when no cell is selected
    expect(
      unwrapErr(
        reduceMatchState(boardState, {
          type: "USE_LIFELINE",
          lifeline: "double",
        }),
      ).code,
    ).toBe("INVALID_PHASE");

    const cellSelected = unwrapOk(
      reduceMatchState(boardState, {
        type: "SELECT_CELL",
        cellId: "lib-history:400:0",
      }),
    );

    // callFriend and twoAnswers are REJECTED in cellSelected
    expect(
      unwrapErr(
        reduceMatchState(cellSelected, {
          type: "USE_LIFELINE",
          lifeline: "callFriend",
        }),
      ).code,
    ).toBe("LIFELINE_INVALID_PHASE");

    expect(
      unwrapErr(
        reduceMatchState(cellSelected, {
          type: "USE_LIFELINE",
          lifeline: "twoAnswers",
        }),
      ).code,
    ).toBe("LIFELINE_INVALID_PHASE");

    // double succeeds in cellSelected
    const doubled = unwrapOk(
      reduceMatchState(cellSelected, {
        type: "USE_LIFELINE",
        lifeline: "double",
      }),
    );
    expect(doubled.teams.A.lifelines.double).toBe(false);
    expect(doubled.activeCell?.activeLifeline).toBe("double");

    // Max 1 lifeline per question: cannot use callFriend after SHOW_QUESTION if double is active
    const doubledActive = unwrapOk(
      reduceMatchState(doubled, { type: "SHOW_QUESTION" }),
    );
    expect(
      unwrapErr(
        reduceMatchState(doubledActive, {
          type: "USE_LIFELINE",
          lifeline: "callFriend",
        }),
      ).code,
    ).toBe("LIFELINE_LIMIT_PER_QUESTION");

    // Finish cell 1 (Team Aturn), play cell 2 (Team B turn) to return back to Team A on cell 3
    let next = unwrapOk(
      reduceMatchState(doubledActive, { type: "REVEAL_ANSWER" }),
    );
    next = unwrapOk(reduceMatchState(next, { type: "AWARD", to: "A" }));
    expect(next.teams.A.score).toBe(800); // 400 * 2
    expect(next.activeTeam).toBe("B");

    // Team B turn: test SHOW_QUESTION -> double REJECTED after SHOW_QUESTION!
    const bSelected = unwrapOk(
      reduceMatchState(next, {
        type: "SELECT_CELL",
        cellId: "lib-geography:200:0",
      }),
    );
    const bQuestion = unwrapOk(
      reduceMatchState(bSelected, { type: "SHOW_QUESTION" }),
    );
    expect(
      unwrapErr(
        reduceMatchState(bQuestion, {
          type: "USE_LIFELINE",
          lifeline: "double",
        }),
      ).code,
    ).toBe("LIFELINE_INVALID_PHASE");

    // Team B activates callFriend (+30s) in questionActive
    const bWithFriend = unwrapOk(
      reduceMatchState(bQuestion, {
        type: "USE_LIFELINE",
        lifeline: "callFriend",
      }),
    );
    expect(bWithFriend.teams.B.lifelines.callFriend).toBe(false);
    expect(bWithFriend.activeCell?.activeLifeline).toBe("callFriend");
    expect(bWithFriend.activeCell?.bonusSecondsAdded).toBe(30);
    expect(getEffectiveQuestionSeconds(bWithFriend)).toBe(90);

    // Cannot combine twoAnswers with callFriend on the same question
    expect(
      unwrapErr(
        reduceMatchState(bWithFriend, {
          type: "USE_LIFELINE",
          lifeline: "twoAnswers",
        }),
      ).code,
    ).toBe("LIFELINE_LIMIT_PER_QUESTION");

    // Complete Team B turn
    next = unwrapOk(reduceMatchState(bWithFriend, { type: "REVEAL_ANSWER" }));
    next = unwrapOk(reduceMatchState(next, { type: "AWARD", to: "B" }));
    expect(next.activeTeam).toBe("A");

    // Team A turn #2: Team A tries to use double again -> LIFELINE_ALREADY_USED
    const aSelected2 = unwrapOk(
      reduceMatchState(next, {
        type: "SELECT_CELL",
        cellId: "football:600:0",
      }),
    );
    expect(
      unwrapErr(
        reduceMatchState(aSelected2, {
          type: "USE_LIFELINE",
          lifeline: "double",
        }),
      ).code,
    ).toBe("LIFELINE_ALREADY_USED");

    // Team A uses twoAnswers in questionActive -> attemptsAllowed: 2
    const aQuestion2 = unwrapOk(
      reduceMatchState(aSelected2, { type: "SHOW_QUESTION" }),
    );
    const aTwoAnswers = unwrapOk(
      reduceMatchState(aQuestion2, {
        type: "USE_LIFELINE",
        lifeline: "twoAnswers",
      }),
    );
    expect(aTwoAnswers.teams.A.lifelines.twoAnswers).toBe(false);
    expect(aTwoAnswers.activeCell?.activeLifeline).toBe("twoAnswers");
    expect(aTwoAnswers.activeCell?.attemptsAllowed).toBe(2);

    // Complete Team A turn #2 and test Team B trying callFriend again -> LIFELINE_ALREADY_USED
    next = unwrapOk(reduceMatchState(aTwoAnswers, { type: "REVEAL_ANSWER" }));
    next = unwrapOk(reduceMatchState(next, { type: "AWARD", to: "A" }));

    const bSelected2 = unwrapOk(
      reduceMatchState(next, {
        type: "SELECT_CELL",
        cellId: "football:200:0",
      }),
    );
    const bQuestion2 = unwrapOk(
      reduceMatchState(bSelected2, { type: "SHOW_QUESTION" }),
    );
    expect(
      unwrapErr(
        reduceMatchState(bQuestion2, {
          type: "USE_LIFELINE",
          lifeline: "callFriend",
        }),
      ).code,
    ).toBe("LIFELINE_ALREADY_USED");

    // Runtime exhaustiveness guard on unknown lifeline value
    const syntheticLifelineState: MatchState = {
      ...bQuestion2,
      teams: {
        ...bQuestion2.teams,
        B: {
          ...bQuestion2.teams.B,
          lifelines: {
            ...bQuestion2.teams.B.lifelines,
            fiftyFifty: true,
          } as MatchState["teams"]["B"]["lifelines"],
        },
      },
    };
    expect(() =>
      reduceMatchState(syntheticLifelineState, {
        type: "USE_LIFELINE",
        lifeline: "fiftyFifty" as LifelineType,
      }),
    ).toThrow(/Unhandled lifeline/);
  });
});

describe("reduceMatchState — SHOW_QUESTION, TIMER_EXPIRED, START_STEAL, REVEAL_ANSWER", () => {
  it("validates SHOW_QUESTION phase and activeCell presence", () => {
    const boardState = setupBoardMatch();
    expect(
      unwrapErr(reduceMatchState(boardState, { type: "SHOW_QUESTION" })).code,
    ).toBe("INVALID_PHASE");

    const brokenCellSelected: MatchState = {
      ...boardState,
      phase: "cellSelected",
      activeCell: null,
    };
    expect(
      unwrapErr(reduceMatchState(brokenCellSelected, { type: "SHOW_QUESTION" }))
        .code,
    ).toBe("INVALID_PHASE");
  });

  it("handles TIMER_EXPIRED and START_STEAL when stealEnabled is true vs false", () => {
    // 1. stealEnabled: true (default)
    const boardStealOn = setupBoardMatch({ settings: { stealEnabled: true } });
    expect(
      unwrapErr(reduceMatchState(boardStealOn, { type: "TIMER_EXPIRED" })).code,
    ).toBe("INVALID_PHASE");
    expect(
      unwrapErr(reduceMatchState(boardStealOn, { type: "START_STEAL" })).code,
    ).toBe("INVALID_PHASE");

    const selectedOn = unwrapOk(
      reduceMatchState(boardStealOn, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    const activeOn = unwrapOk(
      reduceMatchState(selectedOn, { type: "SHOW_QUESTION" }),
    );

    // TIMER_EXPIRED in questionActive -> stealActive
    const stealViaTimer = unwrapOk(
      reduceMatchState(activeOn, { type: "TIMER_EXPIRED" }),
    );
    expect(stealViaTimer.phase).toBe("stealActive");

    // TIMER_EXPIRED in stealActive -> reveal
    const revealViaStealTimer = unwrapOk(
      reduceMatchState(stealViaTimer, { type: "TIMER_EXPIRED" }),
    );
    expect(revealViaStealTimer.phase).toBe("reveal");

    // START_STEAL in questionActive -> stealActive, then REVEAL_ANSWER -> reveal
    const stealViaHost = unwrapOk(
      reduceMatchState(activeOn, { type: "START_STEAL" }),
    );
    expect(stealViaHost.phase).toBe("stealActive");
    const revealFromSteal = unwrapOk(
      reduceMatchState(stealViaHost, { type: "REVEAL_ANSWER" }),
    );
    expect(revealFromSteal.phase).toBe("reveal");

    // 2. stealEnabled: false
    const boardStealOff = setupBoardMatch({
      settings: { stealEnabled: false },
    });
    const selectedOff = unwrapOk(
      reduceMatchState(boardStealOff, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    const activeOff = unwrapOk(
      reduceMatchState(selectedOff, { type: "SHOW_QUESTION" }),
    );

    // START_STEAL rejected with STEAL_DISABLED
    expect(
      unwrapErr(reduceMatchState(activeOff, { type: "START_STEAL" })).code,
    ).toBe("STEAL_DISABLED");

    // TIMER_EXPIRED skips stealActive directly to reveal
    const revealDirectly = unwrapOk(
      reduceMatchState(activeOff, { type: "TIMER_EXPIRED" }),
    );
    expect(revealDirectly.phase).toBe("reveal");
  });

  it("validates REVEAL_ANSWER across questionActive, stealActive, tieBreaker, and invalid phases", () => {
    const boardState = setupBoardMatch();
    expect(
      unwrapErr(reduceMatchState(boardState, { type: "REVEAL_ANSWER" })).code,
    ).toBe("INVALID_PHASE");

    const cellSelected = unwrapOk(
      reduceMatchState(boardState, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(
      unwrapErr(reduceMatchState(cellSelected, { type: "REVEAL_ANSWER" })).code,
    ).toBe("INVALID_PHASE");

    // tieBreaker without loaded question rejects REVEAL_ANSWER
    const emptyTieBreaker = unwrapOk(
      reduceMatchState(boardState, { type: "END_MATCH" }),
    );
    expect(emptyTieBreaker.phase).toBe("tieBreaker");
    expect(
      unwrapErr(reduceMatchState(emptyTieBreaker, { type: "REVEAL_ANSWER" }))
        .code,
    ).toBe("INVALID_PHASE");

    // tieBreaker with loaded question marks isAnswerRevealed = true
    const tbQuestion = makeQuestion("islamic", 400, 1);
    const loadedTieBreaker = unwrapOk(
      reduceMatchState(emptyTieBreaker, {
        type: "START_TIEBREAKER",
        question: tbQuestion,
      }),
    );
    const revealedTieBreaker = unwrapOk(
      reduceMatchState(loadedTieBreaker, { type: "REVEAL_ANSWER" }),
    );
    expect(revealedTieBreaker.tieBreaker?.isAnswerRevealed).toBe(true);
  });
});

describe("reduceMatchState — AWARD & UNDO edge cases", () => {
  it("rejects AWARD before REVEAL_ANSWER (in board, cellSelected, questionActive, stealActive, or broken reveal)", () => {
    const boardState = setupBoardMatch();
    expect(
      unwrapErr(reduceMatchState(boardState, { type: "AWARD", to: "A" })).code,
    ).toBe("INVALID_PHASE");

    const selected = unwrapOk(
      reduceMatchState(boardState, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(
      unwrapErr(reduceMatchState(selected, { type: "AWARD", to: "A" })).code,
    ).toBe("INVALID_PHASE");

    const questionActive = unwrapOk(
      reduceMatchState(selected, { type: "SHOW_QUESTION" }),
    );
    expect(
      unwrapErr(reduceMatchState(questionActive, { type: "AWARD", to: "A" }))
        .code,
    ).toBe("INVALID_PHASE");

    const stealActive = unwrapOk(
      reduceMatchState(questionActive, { type: "START_STEAL" }),
    );
    expect(
      unwrapErr(reduceMatchState(stealActive, { type: "AWARD", to: "B" })).code,
    ).toBe("INVALID_PHASE");

    const brokenReveal: MatchState = {
      ...boardState,
      phase: "reveal",
      activeCell: null,
    };
    expect(
      unwrapErr(reduceMatchState(brokenReveal, { type: "AWARD", to: "A" }))
        .code,
    ).toBe("INVALID_PHASE");

    // M-01: When stealEnabled is false, awarding points to the opposing team in reveal must be rejected with STEAL_DISABLED
    const boardStealOff = setupBoardMatch({
      settings: { stealEnabled: false },
    });
    let revealStealOff = unwrapOk(
      reduceMatchState(boardStealOff, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    revealStealOff = unwrapOk(
      reduceMatchState(revealStealOff, { type: "SHOW_QUESTION" }),
    );
    revealStealOff = unwrapOk(
      reduceMatchState(revealStealOff, { type: "REVEAL_ANSWER" }),
    );
    expect(
      unwrapErr(reduceMatchState(revealStealOff, { type: "AWARD", to: "B" }))
        .code,
    ).toBe("STEAL_DISABLED");
    // Awarding active team ('A') or 'none' remains valid when stealEnabled is false
    expect(
      unwrapOk(reduceMatchState(revealStealOff, { type: "AWARD", to: "A" }))
        .teams.A.score,
    ).toBe(200);
  });

  it("awards tier*2 to active team with double, ONLY base tier on opposing steal even when double is active, and 0 on none while always alternating turns", () => {
    let state = setupBoardMatch(); // Active: A

    // 1. Active Team A uses double and wins 600-tier cell -> +1200, turn becomes B
    state = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-history:600:0",
      }),
    );
    state = unwrapOk(
      reduceMatchState(state, { type: "USE_LIFELINE", lifeline: "double" }),
    );
    state = unwrapOk(reduceMatchState(state, { type: "SHOW_QUESTION" }));
    state = unwrapOk(reduceMatchState(state, { type: "REVEAL_ANSWER" }));
    state = unwrapOk(reduceMatchState(state, { type: "AWARD", to: "A" }));

    expect(state.teams.A.score).toBe(1200);
    expect(state.teams.B.score).toBe(0);
    expect(state.activeTeam).toBe("B");

    // 2. Active Team B uses double on 600-tier cell, fails, Team A steals -> Team A gets ONLY 600 (base points!), turn becomes A
    state = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-geography:600:0",
      }),
    );
    state = unwrapOk(
      reduceMatchState(state, { type: "USE_LIFELINE", lifeline: "double" }),
    );
    state = unwrapOk(reduceMatchState(state, { type: "SHOW_QUESTION" }));
    state = unwrapOk(reduceMatchState(state, { type: "START_STEAL" }));
    state = unwrapOk(reduceMatchState(state, { type: "REVEAL_ANSWER" }));
    state = unwrapOk(reduceMatchState(state, { type: "AWARD", to: "A" }));

    expect(state.teams.A.score).toBe(1800); // 1200 + 600 (NOT +1200)
    expect(state.teams.B.score).toBe(0);
    expect(state.teams.B.lifelines.double).toBe(false);
    expect(state.activeTeam).toBe("A");

    // 3. Active Team A plays 400-tier cell, awarded to 'none' -> 0 points, turn still alternates to B
    state = playSimpleCell(state, "football:400:0", "none");
    expect(state.teams.A.score).toBe(1800);
    expect(state.teams.B.score).toBe(0);
    expect(state.activeTeam).toBe("B");
    expect(state.playedCount).toBe(3);
  });

  it("handles UNDO after doubled win, after steal win, empty history rejection, and active-question rejection", () => {
    const initialBoard = setupBoardMatch();

    // Empty history -> NOTHING_TO_UNDO
    expect(
      unwrapErr(reduceMatchState(initialBoard, { type: "UNDO" })).code,
    ).toBe("NOTHING_TO_UNDO");

    // 1. Play doubled win for Team A on 600-tier cell
    let state = unwrapOk(
      reduceMatchState(initialBoard, {
        type: "SELECT_CELL",
        cellId: "lib-history:600:0",
      }),
    );
    state = unwrapOk(
      reduceMatchState(state, { type: "USE_LIFELINE", lifeline: "double" }),
    );
    state = unwrapOk(reduceMatchState(state, { type: "SHOW_QUESTION" }));
    state = unwrapOk(reduceMatchState(state, { type: "REVEAL_ANSWER" }));
    state = unwrapOk(reduceMatchState(state, { type: "AWARD", to: "A" }));

    expect(state.teams.A.score).toBe(1200);
    expect(state.teams.A.lifelines.double).toBe(false);
    expect(state.activeTeam).toBe("B");
    expect(state.playedCount).toBe(1);

    // Reject UNDO during an active question (cellSelected, questionActive, stealActive)
    const nextSelected = unwrapOk(
      reduceMatchState(state, {
        type: "SELECT_CELL",
        cellId: "lib-history:200:0",
      }),
    );
    expect(
      unwrapErr(reduceMatchState(nextSelected, { type: "UNDO" })).code,
    ).toBe("INVALID_PHASE");

    const nextQuestion = unwrapOk(
      reduceMatchState(nextSelected, { type: "SHOW_QUESTION" }),
    );
    expect(
      unwrapErr(reduceMatchState(nextQuestion, { type: "UNDO" })).code,
    ).toBe("INVALID_PHASE");

    const nextSteal = unwrapOk(
      reduceMatchState(nextQuestion, { type: "START_STEAL" }),
    );
    expect(unwrapErr(reduceMatchState(nextSteal, { type: "UNDO" })).code).toBe(
      "INVALID_PHASE",
    );

    // UNDO immediately after doubled win restores score=0, cell unplayed, activeTeam='A', AND restores double lifeline!
    const undoneDoubled = unwrapOk(reduceMatchState(state, { type: "UNDO" }));
    expect(undoneDoubled.phase).toBe("board");
    expect(undoneDoubled.teams.A.score).toBe(0);
    expect(undoneDoubled.teams.A.lifelines.double).toBe(true);
    expect(undoneDoubled.activeTeam).toBe("A");
    expect(undoneDoubled.playedCount).toBe(0);
    expect(getRemainingCellsCount(undoneDoubled)).toBe(36);
    expect(undoneDoubled.history).toHaveLength(0);

    // 2. Steal win followed immediately by UNDO
    let stealFlow = unwrapOk(
      reduceMatchState(undoneDoubled, {
        type: "SELECT_CELL",
        cellId: "football:400:0",
      }),
    );
    stealFlow = unwrapOk(
      reduceMatchState(stealFlow, { type: "SHOW_QUESTION" }),
    );
    stealFlow = unwrapOk(reduceMatchState(stealFlow, { type: "START_STEAL" }));
    stealFlow = unwrapOk(
      reduceMatchState(stealFlow, { type: "REVEAL_ANSWER" }),
    );
    stealFlow = unwrapOk(
      reduceMatchState(stealFlow, { type: "AWARD", to: "B" }),
    );

    expect(stealFlow.teams.B.score).toBe(400);
    expect(stealFlow.activeTeam).toBe("B");

    const undoneSteal = unwrapOk(reduceMatchState(stealFlow, { type: "UNDO" }));
    expect(undoneSteal.teams.A.score).toBe(0);
    expect(undoneSteal.teams.B.score).toBe(0);
    expect(undoneSteal.activeTeam).toBe("A");
    expect(getRemainingCellsCount(undoneSteal)).toBe(36);
  });
});

describe("reduceMatchState — 36th cell completion, END_MATCH, TIEBREAKER, REMATCH", () => {
  it("transitions to finished when 36th cell ends with a winner (A or B), and supports UNDO from finished", () => {
    let state = setupBoardMatch();
    const allCellIds = state.board.flatMap((col) =>
      col.cells.map((c) => c.cellId),
    );
    expect(allCellIds).toHaveLength(36);

    // Play first 35 cells: Team A wins cell 0 (200), others 'none'
    for (let i = 0; i < 35; i += 1) {
      const cellId = allCellIds[i];
      if (!cellId) {
        throw new Error("Missing cellId");
      }
      state = playSimpleCell(state, cellId, i === 0 ? "A" : "none");
      expect(state.phase).toBe("board");
    }

    const lastCellId = allCellIds[35];
    if (!lastCellId) {
      throw new Error("Missing 36th cellId");
    }

    // Case 1: Team A leads after 36th cell -> winner: "A"
    const finishedA = playSimpleCell(state, lastCellId, "none");
    expect(finishedA.phase).toBe("finished");
    expect(finishedA.winner).toBe("A");
    expect(finishedA.playedCount).toBe(36);

    // UNDO from finished restores back to board with 1 cell remaining
    const undoneFromFinished = unwrapOk(
      reduceMatchState(finishedA, { type: "UNDO" }),
    );
    expect(undoneFromFinished.phase).toBe("board");
    expect(undoneFromFinished.winner).toBeNull();
    expect(getRemainingCellsCount(undoneFromFinished)).toBe(1);

    // Case 2: Team B wins 36th cell (600 pts > Team A's 200 pts) -> winner: "B"
    const finishedB = playSimpleCell(undoneFromFinished, lastCellId, "B");
    expect(finishedB.phase).toBe("finished");
    expect(finishedB.winner).toBe("B");
    expect(finishedB.teams.B.score).toBe(600);
  });

  it("transitions to tieBreaker when 36th cell ends in a tie, and supports UNDO from tieBreaker", () => {
    let state = setupBoardMatch();
    const allCellIds = state.board.flatMap((col) =>
      col.cells.map((c) => c.cellId),
    );

    for (let i = 0; i < 35; i += 1) {
      const cellId = allCellIds[i];
      if (!cellId) {
        throw new Error("Missing cellId");
      }
      state = playSimpleCell(state, cellId, "none");
    }

    const lastCellId = allCellIds[35];
    if (!lastCellId) {
      throw new Error("Missing 36th cellId");
    }

    // Both at 0 after 36th cell -> tieBreaker
    const tiedAt36 = playSimpleCell(state, lastCellId, "none");
    expect(tiedAt36.phase).toBe("tieBreaker");
    expect(tiedAt36.winner).toBeNull();
    expect(tiedAt36.tieBreaker).toBeNull();

    // UNDO from tieBreaker returns cleanly to board before 36th cell
    const undoneTie = unwrapOk(reduceMatchState(tiedAt36, { type: "UNDO" }));
    expect(undoneTie.phase).toBe("board");
    expect(getRemainingCellsCount(undoneTie)).toBe(1);
  });

  it("handles END_MATCH early win (A or B) and early tie (with and without tieBreakerQuestion)", () => {
    const setupState = createInitialMatchState();
    expect(
      unwrapErr(reduceMatchState(setupState, { type: "END_MATCH" })).code,
    ).toBe("INVALID_PHASE");

    const boardState = setupBoardMatch();

    // 1. Early tie WITHOUT tieBreakerQuestion
    const earlyTieEmpty = unwrapOk(
      reduceMatchState(boardState, { type: "END_MATCH" }),
    );
    expect(earlyTieEmpty.phase).toBe("tieBreaker");
    expect(earlyTieEmpty.winner).toBeNull();
    expect(earlyTieEmpty.tieBreaker).toBeNull();

    // 2. Early tie WITH tieBreakerQuestion
    const reserveQ = makeQuestion("islamic", 400, 1);
    const earlyTieLoaded = unwrapOk(
      reduceMatchState(boardState, {
        type: "END_MATCH",
        tieBreakerQuestion: reserveQ,
      }),
    );
    expect(earlyTieLoaded.phase).toBe("tieBreaker");
    expect(earlyTieLoaded.tieBreaker).toEqual({
      round: 1,
      currentTeam: "A",
      question: reserveQ,
      isAnswerRevealed: false,
    });

    // 3. Early win for Team A
    const aLeading = playSimpleCell(boardState, "lib-history:200:0", "A");
    const earlyWinA = unwrapOk(
      reduceMatchState(aLeading, { type: "END_MATCH" }),
    );
    expect(earlyWinA.phase).toBe("finished");
    expect(earlyWinA.winner).toBe("A");

    // 4. Early win for Team B
    const bLeading = playSimpleCell(boardState, "lib-history:200:0", "B");
    const earlyWinB = unwrapOk(
      reduceMatchState(bLeading, { type: "END_MATCH" }),
    );
    expect(earlyWinB.phase).toBe("finished");
    expect(earlyWinB.winner).toBe("B");
  });

  it("runs sudden-death tieBreaker flow (START_TIEBREAKER, AWARD none advancing rounds, AWARD A/B finishing) and REMATCH", () => {
    const boardState = setupBoardMatch({
      settings: { answerSeconds: 45, sfxEnabled: false },
    });

    // Reject START_TIEBREAKER and REMATCH outside their allowed phases
    const q1 = makeQuestion("islamic", 400, 1);
    const q2 = makeQuestion("science-tech", 400, 2);
    expect(
      unwrapErr(
        reduceMatchState(boardState, {
          type: "START_TIEBREAKER",
          question: q1,
        }),
      ).code,
    ).toBe("INVALID_PHASE");
    expect(
      unwrapErr(
        reduceMatchState(boardState, {
          type: "REMATCH",
          matchId: "rematch-1",
          starterTeam: "B",
        }),
      ).code,
    ).toBe("INVALID_PHASE");

    // Enter tieBreaker without question
    let tbState = unwrapOk(reduceMatchState(boardState, { type: "END_MATCH" }));
    expect(tbState.phase).toBe("tieBreaker");

    // Cannot AWARD in tieBreaker before START_TIEBREAKER loads a question
    expect(
      unwrapErr(reduceMatchState(tbState, { type: "AWARD", to: "A" })).code,
    ).toBe("MISSING_TIEBREAKER_QUESTION");

    // Load round 1 tie-breaker question
    tbState = unwrapOk(
      reduceMatchState(tbState, { type: "START_TIEBREAKER", question: q1 }),
    );
    expect(tbState.tieBreaker).toEqual({
      round: 1,
      currentTeam: "A",
      question: q1,
      isAnswerRevealed: false,
    });

    // Round 1: neither team gets it ('none') -> advances round to 2 and alternates currentTeam to 'B'
    tbState = unwrapOk(
      reduceMatchState(tbState, { type: "AWARD", to: "none" }),
    );
    expect(tbState.phase).toBe("tieBreaker");
    expect(tbState.tieBreaker?.round).toBe(2);
    expect(tbState.tieBreaker?.currentTeam).toBe("B");
    expect(tbState.tieBreaker?.isAnswerRevealed).toBe(false);

    // Host can also dispatch START_TIEBREAKER with a fresh question when tieBreaker already exists
    tbState = unwrapOk(
      reduceMatchState(tbState, { type: "START_TIEBREAKER", question: q2 }),
    );
    expect(tbState.tieBreaker?.round).toBe(3);
    expect(tbState.tieBreaker?.currentTeam).toBe("A");
    expect(tbState.tieBreaker?.question.id).toBe(q2.id);

    // Sudden-death winner: Team B answers correctly -> phase: 'finished', winner: 'B'
    const finished = unwrapOk(
      reduceMatchState(tbState, { type: "AWARD", to: "B" }),
    );
    expect(finished.phase).toBe("finished");
    expect(finished.winner).toBe("B");
    expect(finished.tieBreaker?.isAnswerRevealed).toBe(true);

    // REMATCH preserves team names, colors, and settings, while resetting scores, lifelines, board, and history
    const rematched = unwrapOk(
      reduceMatchState(finished, {
        type: "REMATCH",
        matchId: "match-2",
        starterTeam: "B",
      }),
    );
    expect(rematched.matchId).toBe("match-2");
    expect(rematched.phase).toBe("categoryDraft");
    expect(rematched.activeTeam).toBe("B");
    expect(rematched.draft).toEqual({
      starterTeam: "B",
      currentDrafter: "B",
      pickedCategoryIds: [],
    });
    expect(rematched.settings.answerSeconds).toBe(45);
    expect(rematched.settings.sfxEnabled).toBe(false);
    expect(rematched.teams.A).toEqual({
      id: "A",
      name: "النسور",
      color: "turquoise",
      score: 0,
      lifelines: { double: true, callFriend: true, twoAnswers: true },
    });
    expect(rematched.teams.B).toEqual({
      id: "B",
      name: "الصقور",
      color: "amber",
      score: 0,
      lifelines: { double: true, callFriend: true, twoAnswers: true },
    });
    expect(rematched.board).toEqual([]);
    expect(rematched.activeCell).toBeNull();
    expect(rematched.tieBreaker).toBeNull();
    expect(rematched.winner).toBeNull();
    expect(rematched.playedCount).toBe(0);
    expect(rematched.history).toEqual([]);
  });

  it("throws via assertNever on unknown runtime action", () => {
    const state = createInitialMatchState();
    expect(() =>
      reduceMatchState(state, {
        type: "NOT_A_REAL_ACTION",
      } as unknown as GameAction),
    ).toThrow(/Unhandled GameAction/);
  });
});
