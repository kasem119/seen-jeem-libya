import {
  GAME_DEFAULTS,
  assertNever,
  err,
  ok,
  type BoardCell,
  type BoardColumn,
  type EngineError,
  type GameAction,
  type LifelineType,
  type MatchHistorySnapshot,
  type MatchState,
  type Result,
  type Team,
  type TeamId,
} from "@sjl/shared";
import { createDefaultSettings, createTeam, otherTeam } from "./state";

function findCell(
  board: readonly BoardColumn[],
  cellId: string,
): BoardCell | null {
  for (const column of board) {
    for (const cell of column.cells) {
      if (cell.cellId === cellId) {
        return cell;
      }
    }
  }
  return null;
}

function updateCell(
  board: readonly BoardColumn[],
  cellId: string,
  updater: (cell: BoardCell) => BoardCell,
): readonly BoardColumn[] {
  return board.map((column) => ({
    ...column,
    cells: column.cells.map((cell) =>
      cell.cellId === cellId ? updater(cell) : cell,
    ),
  }));
}

function totalBoardCells(board: readonly BoardColumn[]): number {
  return board.reduce((sum, col) => sum + col.cells.length, 0);
}

function updateTeam(
  teams: Readonly<Record<TeamId, Team>>,
  teamId: TeamId,
  updater: (team: Team) => Team,
): Readonly<Record<TeamId, Team>> {
  return {
    ...teams,
    [teamId]: updater(teams[teamId]),
  };
}

function restoreLifelineForSnapshot(
  teams: Readonly<Record<TeamId, Team>>,
  activeTeam: TeamId,
  usedLifeline: LifelineType | null,
): Readonly<Record<TeamId, Team>> {
  if (!usedLifeline) {
    return teams;
  }
  return updateTeam(teams, activeTeam, (team) => ({
    ...team,
    lifelines: {
      ...team.lifelines,
      [usedLifeline]: true,
    },
  }));
}

function isValidBoard(board: readonly BoardColumn[]): boolean {
  if (board.length !== GAME_DEFAULTS.categoriesPerMatch) {
    return false;
  }
  return board.every(
    (col) => col.cells.length === GAME_DEFAULTS.cellsPerCategory,
  );
}

export function reduceMatchState(
  state: MatchState,
  action: GameAction,
): Result<MatchState, EngineError> {
  switch (action.type) {
    case "START_MATCH": {
      if (state.phase !== "setup") {
        return err({
          code: "INVALID_PHASE",
          message: "START_MATCH is only allowed in setup phase.",
        });
      }
      const settings = createDefaultSettings({
        ...state.settings,
        ...action.settings,
      });
      return ok({
        matchId: action.matchId,
        phase: "categoryDraft",
        settings,
        teams: {
          A: createTeam("A", action.teamA.name, action.teamA.color),
          B: createTeam("B", action.teamB.name, action.teamB.color),
        },
        activeTeam: action.starterTeam,
        draft: {
          starterTeam: action.starterTeam,
          currentDrafter: action.starterTeam,
          pickedCategoryIds: [],
        },
        board: [],
        activeCell: null,
        tieBreaker: null,
        winner: null,
        playedCount: 0,
        history: [],
      });
    }

    case "PICK_CATEGORY": {
      if (state.phase !== "categoryDraft") {
        return err({
          code: "INVALID_PHASE",
          message: "PICK_CATEGORY is only allowed in categoryDraft phase.",
        });
      }
      if (
        state.draft.pickedCategoryIds.length >= GAME_DEFAULTS.categoriesPerMatch
      ) {
        return err({
          code: "DRAFT_COMPLETE",
          message: "All 6 categories have already been picked.",
        });
      }
      if (state.draft.pickedCategoryIds.includes(action.categoryId)) {
        return err({
          code: "DUPLICATE_CATEGORY",
          message: `Category ${action.categoryId} has already been picked.`,
        });
      }

      const nextPicked = [...state.draft.pickedCategoryIds, action.categoryId];
      const nextDrafter = otherTeam(state.draft.currentDrafter);

      if (nextPicked.length < GAME_DEFAULTS.categoriesPerMatch) {
        return ok({
          ...state,
          draft: {
            ...state.draft,
            currentDrafter: nextDrafter,
            pickedCategoryIds: nextPicked,
          },
        });
      }

      if (!action.board || !isValidBoard(action.board)) {
        return err({
          code: "MISSING_BOARD",
          message:
            "A valid 6x6 board is required when picking the 6th category.",
        });
      }

      return ok({
        ...state,
        phase: "board",
        activeTeam: state.draft.starterTeam,
        draft: {
          ...state.draft,
          currentDrafter: nextDrafter,
          pickedCategoryIds: nextPicked,
        },
        board: action.board,
      });
    }

    case "SELECT_CELL": {
      if (state.phase !== "board") {
        return err({
          code: "INVALID_PHASE",
          message: "SELECT_CELL is only allowed in board phase.",
        });
      }
      const cell = findCell(state.board, action.cellId);
      if (!cell) {
        return err({
          code: "CELL_NOT_FOUND",
          message: `Cell ${action.cellId} does not exist on the board.`,
        });
      }
      if (cell.isPlayed) {
        return err({
          code: "CELL_ALREADY_PLAYED",
          message: `Cell ${action.cellId} has already been played.`,
        });
      }
      return ok({
        ...state,
        phase: "cellSelected",
        activeCell: {
          cellId: cell.cellId,
          categoryId: cell.categoryId,
          tier: cell.tier,
          question: cell.question,
          activeLifeline: null,
          bonusSecondsAdded: 0,
          attemptsAllowed: 1,
        },
      });
    }

    case "USE_LIFELINE": {
      if (!state.activeCell) {
        return err({
          code: "INVALID_PHASE",
          message: "No active cell selected for lifeline activation.",
        });
      }

      if (state.activeCell.activeLifeline !== null) {
        return err({
          code: "LIFELINE_LIMIT_PER_QUESTION",
          message: "At most 1 lifeline can be used per question.",
        });
      }

      const activeTeamObj = state.teams[state.activeTeam];
      if (!activeTeamObj.lifelines[action.lifeline]) {
        return err({
          code: "LIFELINE_ALREADY_USED",
          message: `Team ${state.activeTeam} has already used ${action.lifeline}.`,
        });
      }

      if (action.lifeline === "double") {
        if (state.phase !== "cellSelected") {
          return err({
            code: "LIFELINE_INVALID_PHASE",
            message:
              "Double points (دبّلها) can only be activated before showing the question.",
          });
        }
        return ok({
          ...state,
          teams: updateTeam(state.teams, state.activeTeam, (team) => ({
            ...team,
            lifelines: { ...team.lifelines, double: false },
          })),
          activeCell: {
            ...state.activeCell,
            activeLifeline: "double",
          },
        });
      }

      if (state.phase !== "questionActive") {
        return err({
          code: "LIFELINE_INVALID_PHASE",
          message: `${action.lifeline} can only be activated during questionActive.`,
        });
      }

      if (action.lifeline === "callFriend") {
        return ok({
          ...state,
          teams: updateTeam(state.teams, state.activeTeam, (team) => ({
            ...team,
            lifelines: { ...team.lifelines, callFriend: false },
          })),
          activeCell: {
            ...state.activeCell,
            activeLifeline: "callFriend",
            bonusSecondsAdded: state.settings.callFriendBonusSeconds,
          },
        });
      }

      if (action.lifeline === "twoAnswers") {
        return ok({
          ...state,
          teams: updateTeam(state.teams, state.activeTeam, (team) => ({
            ...team,
            lifelines: { ...team.lifelines, twoAnswers: false },
          })),
          activeCell: {
            ...state.activeCell,
            activeLifeline: "twoAnswers",
            attemptsAllowed: 2,
          },
        });
      }

      return assertNever(action.lifeline, "Unhandled lifeline");
    }

    case "SHOW_QUESTION": {
      if (state.phase !== "cellSelected" || !state.activeCell) {
        return err({
          code: "INVALID_PHASE",
          message: "SHOW_QUESTION is only allowed in cellSelected phase.",
        });
      }
      return ok({
        ...state,
        phase: "questionActive",
      });
    }

    case "TIMER_EXPIRED": {
      if (state.phase === "questionActive") {
        return ok({
          ...state,
          phase: state.settings.stealEnabled ? "stealActive" : "reveal",
        });
      }
      if (state.phase === "stealActive") {
        return ok({
          ...state,
          phase: "reveal",
        });
      }
      return err({
        code: "INVALID_PHASE",
        message:
          "TIMER_EXPIRED is only allowed in questionActive or stealActive.",
      });
    }

    case "START_STEAL": {
      if (state.phase !== "questionActive") {
        return err({
          code: "INVALID_PHASE",
          message: "START_STEAL is only allowed in questionActive phase.",
        });
      }
      if (!state.settings.stealEnabled) {
        return err({
          code: "STEAL_DISABLED",
          message: "Steal window is disabled in match settings.",
        });
      }
      return ok({
        ...state,
        phase: "stealActive",
      });
    }

    case "REVEAL_ANSWER": {
      if (state.phase === "questionActive" || state.phase === "stealActive") {
        return ok({
          ...state,
          phase: "reveal",
        });
      }
      if (state.phase === "tieBreaker" && state.tieBreaker) {
        return ok({
          ...state,
          tieBreaker: {
            ...state.tieBreaker,
            isAnswerRevealed: true,
          },
        });
      }
      return err({
        code: "INVALID_PHASE",
        message:
          "REVEAL_ANSWER is only allowed in questionActive, stealActive, or active tieBreaker.",
      });
    }

    case "AWARD": {
      if (state.phase === "tieBreaker") {
        if (!state.tieBreaker) {
          return err({
            code: "MISSING_TIEBREAKER_QUESTION",
            message: "Start a tie-breaker question before awarding.",
          });
        }
        if (action.to === "A" || action.to === "B") {
          return ok({
            ...state,
            phase: "finished",
            winner: action.to,
            tieBreaker: {
              ...state.tieBreaker,
              isAnswerRevealed: true,
            },
          });
        }
        return ok({
          ...state,
          tieBreaker: {
            ...state.tieBreaker,
            round: state.tieBreaker.round + 1,
            currentTeam: otherTeam(state.tieBreaker.currentTeam),
            isAnswerRevealed: false,
          },
        });
      }

      if (state.phase !== "reveal" || !state.activeCell) {
        return err({
          code: "INVALID_PHASE",
          message: "AWARD is only allowed in reveal or tieBreaker phase.",
        });
      }

      if (
        !state.settings.stealEnabled &&
        action.to !== "none" &&
        action.to !== state.activeTeam
      ) {
        return err({
          code: "STEAL_DISABLED",
          message: "Steal award is disabled in match settings.",
        });
      }

      const activeCell = state.activeCell;
      const snapshot: MatchHistorySnapshot = {
        teams: restoreLifelineForSnapshot(
          state.teams,
          state.activeTeam,
          activeCell.activeLifeline,
        ),
        activeTeam: state.activeTeam,
        board: state.board,
        playedCount: state.playedCount,
        lastAwardedCellId: activeCell.cellId,
      };

      const isActiveTeamAwarded = action.to === state.activeTeam;
      const awardedPoints =
        action.to === "none"
          ? 0
          : isActiveTeamAwarded && activeCell.activeLifeline === "double"
            ? activeCell.tier * 2
            : activeCell.tier;

      const nextTeams =
        action.to === "none"
          ? state.teams
          : updateTeam(state.teams, action.to, (team) => ({
              ...team,
              score: Math.max(0, team.score + awardedPoints),
            }));

      const nextBoard = updateCell(state.board, activeCell.cellId, (cell) => ({
        ...cell,
        isPlayed: true,
        awardedTo: action.to,
        awardedPoints,
        usedLifeline: activeCell.activeLifeline,
      }));

      const nextPlayedCount = state.playedCount + 1;
      const nextActiveTeam = otherTeam(state.activeTeam);
      const boardComplete = nextPlayedCount >= totalBoardCells(nextBoard);

      if (!boardComplete) {
        return ok({
          ...state,
          phase: "board",
          teams: nextTeams,
          activeTeam: nextActiveTeam,
          board: nextBoard,
          activeCell: null,
          playedCount: nextPlayedCount,
          history: [...state.history, snapshot],
        });
      }

      if (nextTeams.A.score === nextTeams.B.score) {
        return ok({
          ...state,
          phase: "tieBreaker",
          teams: nextTeams,
          activeTeam: nextActiveTeam,
          board: nextBoard,
          activeCell: null,
          tieBreaker: null,
          winner: null,
          playedCount: nextPlayedCount,
          history: [...state.history, snapshot],
        });
      }

      const winner: TeamId = nextTeams.A.score > nextTeams.B.score ? "A" : "B";
      return ok({
        ...state,
        phase: "finished",
        teams: nextTeams,
        activeTeam: nextActiveTeam,
        board: nextBoard,
        activeCell: null,
        tieBreaker: null,
        winner,
        playedCount: nextPlayedCount,
        history: [...state.history, snapshot],
      });
    }

    case "UNDO": {
      if (state.history.length === 0) {
        return err({
          code: "NOTHING_TO_UNDO",
          message: "No previous award snapshot to undo.",
        });
      }
      if (
        state.phase !== "board" &&
        state.phase !== "reveal" &&
        state.phase !== "finished" &&
        state.phase !== "tieBreaker"
      ) {
        return err({
          code: "INVALID_PHASE",
          message: "UNDO is not allowed during an active question.",
        });
      }

      const lastSnapshot = state.history[state.history.length - 1];
      if (!lastSnapshot) {
        return err({
          code: "NOTHING_TO_UNDO",
          message: "No previous award snapshot to undo.",
        });
      }

      return ok({
        ...state,
        phase: "board",
        teams: lastSnapshot.teams,
        activeTeam: lastSnapshot.activeTeam,
        board: lastSnapshot.board,
        activeCell: null,
        tieBreaker: null,
        winner: null,
        playedCount: lastSnapshot.playedCount,
        history: state.history.slice(0, -1),
      });
    }

    case "END_MATCH": {
      if (state.phase !== "board") {
        return err({
          code: "INVALID_PHASE",
          message: "END_MATCH is only allowed from the board phase.",
        });
      }

      if (state.teams.A.score === state.teams.B.score) {
        return ok({
          ...state,
          phase: "tieBreaker",
          winner: null,
          tieBreaker: action.tieBreakerQuestion
            ? {
                round: 1,
                currentTeam: state.activeTeam,
                question: action.tieBreakerQuestion,
                isAnswerRevealed: false,
              }
            : null,
        });
      }

      const winner: TeamId =
        state.teams.A.score > state.teams.B.score ? "A" : "B";
      return ok({
        ...state,
        phase: "finished",
        winner,
      });
    }

    case "START_TIEBREAKER": {
      if (state.phase !== "tieBreaker") {
        return err({
          code: "INVALID_PHASE",
          message: "START_TIEBREAKER is only allowed in tieBreaker phase.",
        });
      }
      const nextRound = state.tieBreaker ? state.tieBreaker.round + 1 : 1;
      const nextTeam = state.tieBreaker
        ? otherTeam(state.tieBreaker.currentTeam)
        : state.activeTeam;
      return ok({
        ...state,
        tieBreaker: {
          round: nextRound,
          currentTeam: nextTeam,
          question: action.question,
          isAnswerRevealed: false,
        },
      });
    }

    case "REMATCH": {
      if (state.phase !== "finished") {
        return err({
          code: "INVALID_PHASE",
          message: "REMATCH is only allowed in finished phase.",
        });
      }
      return ok({
        matchId: action.matchId,
        phase: "categoryDraft",
        settings: state.settings,
        teams: {
          A: createTeam("A", state.teams.A.name, state.teams.A.color),
          B: createTeam("B", state.teams.B.name, state.teams.B.color),
        },
        activeTeam: action.starterTeam,
        draft: {
          starterTeam: action.starterTeam,
          currentDrafter: action.starterTeam,
          pickedCategoryIds: [],
        },
        board: [],
        activeCell: null,
        tieBreaker: null,
        winner: null,
        playedCount: 0,
        history: [],
      });
    }

    default:
      return assertNever(action, "Unhandled GameAction");
  }
}
