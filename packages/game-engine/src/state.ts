import {
  GAME_DEFAULTS,
  POINT_TIERS,
  err,
  ok,
  type BoardCell,
  type BoardColumn,
  type EngineError,
  type MatchQuestion,
  type MatchSettings,
  type MatchState,
  type PointTier,
  type Result,
  type Team,
  type TeamColorToken,
  type TeamId,
} from "@sjl/shared";

export function otherTeam(teamId: TeamId): TeamId {
  return teamId === "A" ? "B" : "A";
}

export function createDefaultSettings(
  overrides?: Partial<MatchSettings>,
): MatchSettings {
  return {
    answerSeconds: overrides?.answerSeconds ?? GAME_DEFAULTS.answerSeconds,
    stealSeconds: overrides?.stealSeconds ?? GAME_DEFAULTS.stealSeconds,
    callFriendBonusSeconds:
      overrides?.callFriendBonusSeconds ?? GAME_DEFAULTS.callFriendBonusSeconds,
    tiebreakerSeconds:
      overrides?.tiebreakerSeconds ?? GAME_DEFAULTS.tiebreakerSeconds,
    stealEnabled: overrides?.stealEnabled ?? GAME_DEFAULTS.stealEnabled,
    sfxEnabled: overrides?.sfxEnabled ?? GAME_DEFAULTS.sfxEnabled,
    reducedMotion: overrides?.reducedMotion ?? false,
  };
}

export function createTeam(
  id: TeamId,
  name: string,
  color: TeamColorToken,
): Team {
  return {
    id,
    name,
    color,
    score: 0,
    lifelines: {
      double: true,
      callFriend: true,
      twoAnswers: true,
    },
  };
}

export function createInitialMatchState(
  matchId = "match-init",
  settingsOverrides?: Partial<MatchSettings>,
): MatchState {
  return {
    matchId,
    phase: "setup",
    settings: createDefaultSettings(settingsOverrides),
    teams: {
      A: createTeam("A", "الفريق الأول", "turquoise"),
      B: createTeam("B", "الفريق الثاني", "amber"),
    },
    activeTeam: "A",
    draft: {
      starterTeam: "A",
      currentDrafter: "A",
      pickedCategoryIds: [],
    },
    board: [],
    activeCell: null,
    tieBreaker: null,
    winner: null,
    playedCount: 0,
    history: [],
  };
}

/**
 * Deterministic PRNG (Mulberry32) so pool selection stays 100% pure.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input: string | number): number {
  if (typeof input === "number") {
    return input >>> 0;
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    const swap = copy[j];
    if (current !== undefined && swap !== undefined) {
      copy[i] = swap;
      copy[j] = current;
    }
  }
  return copy;
}

export interface CategoryPoolInput {
  readonly categoryId: string;
  readonly nameAr: string;
  readonly coverMediaUrl: string | null;
  readonly questions: readonly MatchQuestion[];
}

export interface BuildBoardOptions {
  readonly categories: readonly CategoryPoolInput[];
  readonly playedQuestionIds?: readonly string[];
  readonly seed: string | number;
}

/**
 * Deterministically builds a 6x6 board (2x200, 2x400, 2x600 per category),
 * preferring unseen questions and falling back to played questions only if exhausted.
 */
export function buildBoardFromPool(
  options: BuildBoardOptions,
): Result<readonly BoardColumn[], EngineError> {
  if (options.categories.length !== GAME_DEFAULTS.categoriesPerMatch) {
    return err({
      code: "MISSING_BOARD",
      message: `Expected ${GAME_DEFAULTS.categoriesPerMatch} categories to build the board.`,
    });
  }

  const rng = createSeededRng(hashSeed(options.seed));
  const playedSet = new Set(options.playedQuestionIds ?? []);
  const columns: BoardColumn[] = [];

  for (const category of options.categories) {
    const cells: BoardCell[] = [];

    for (const tier of POINT_TIERS) {
      const tierQuestions = category.questions.filter((q) => q.tier === tier);
      if (tierQuestions.length < GAME_DEFAULTS.cellsPerTierPerCategory) {
        return err({
          code: "MISSING_BOARD",
          message: `Category ${category.categoryId} lacks at least 2 questions for tier ${tier}.`,
        });
      }

      const unseen = shuffleDeterministic(
        tierQuestions.filter((q) => !playedSet.has(q.id)),
        rng,
      );
      const seen = shuffleDeterministic(
        tierQuestions.filter((q) => playedSet.has(q.id)),
        rng,
      );
      const prioritized = [...unseen, ...seen];

      for (const slotIndex of [0, 1] as const) {
        const question = prioritized[slotIndex];
        if (!question) {
          return err({
            code: "MISSING_BOARD",
            message: `Unable to select question for ${category.categoryId} tier ${tier}.`,
          });
        }
        cells.push({
          cellId: `${category.categoryId}:${tier}:${slotIndex}`,
          categoryId: category.categoryId,
          tier: tier as PointTier,
          slotIndex,
          question,
          isPlayed: false,
          awardedTo: null,
          awardedPoints: 0,
          usedLifeline: null,
        });
      }
    }

    columns.push({
      categoryId: category.categoryId,
      nameAr: category.nameAr,
      coverMediaUrl: category.coverMediaUrl,
      cells,
    });
  }

  return ok(columns);
}
