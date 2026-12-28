import type {
  LifelineType,
  MatchQuestion,
  MatchState,
  Team,
} from "@sjl/shared";
import { otherTeam } from "./state";

export function getActiveTeam(state: MatchState): Team {
  return state.teams[state.activeTeam];
}

export function getOpposingTeam(state: MatchState): Team {
  return state.teams[otherTeam(state.activeTeam)];
}

export function getEffectiveQuestionSeconds(state: MatchState): number {
  const bonus = state.activeCell?.bonusSecondsAdded ?? 0;
  return state.settings.answerSeconds + bonus;
}

export function getRemainingCellsCount(state: MatchState): number {
  let remaining = 0;
  for (const col of state.board) {
    for (const cell of col.cells) {
      if (!cell.isPlayed) {
        remaining += 1;
      }
    }
  }
  return remaining;
}

export function canUseLifeline(
  state: MatchState,
  lifeline: LifelineType,
): boolean {
  if (!state.activeCell) {
    return false;
  }
  if (state.activeCell.activeLifeline !== null) {
    return false;
  }
  if (!state.teams[state.activeTeam].lifelines[lifeline]) {
    return false;
  }
  if (lifeline === "double") {
    return state.phase === "cellSelected";
  }
  return state.phase === "questionActive";
}

/**
 * Selects a reserve 400-tier tie-breaker question, preferring categories NOT used
 * in the current match, then falling back to any unused 400-tier question.
 */
export function selectTieBreakerQuestion(
  state: MatchState,
  reservePool: readonly MatchQuestion[],
  usedTieBreakerIds: readonly string[] = [],
): MatchQuestion | null {
  const usedCategoryIds = new Set(state.draft.pickedCategoryIds);
  const usedQuestionIds = new Set(usedTieBreakerIds);
  for (const col of state.board) {
    for (const cell of col.cells) {
      usedQuestionIds.add(cell.question.id);
    }
  }

  const eligible400 = reservePool.filter(
    (q) => q.tier === 400 && !usedQuestionIds.has(q.id),
  );
  const fromUnusedCategory = eligible400.find(
    (q) => !usedCategoryIds.has(q.categoryId),
  );
  if (fromUnusedCategory) {
    return fromUnusedCategory;
  }
  return eligible400[0] ?? null;
}
