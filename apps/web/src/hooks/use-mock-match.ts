import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  GAME_DEFAULTS as D,
  type MatchState as State,
  type GameAction,
  type MatchSettings,
  type TeamId,
  type MatchQuestion,
  assertNever,
} from "@sjl/shared";
import { catalog, buildBoard, puzzle } from "../components/game/samples";
export const other = (id: TeamId): TeamId => (id === "A" ? "B" : "A");
export const toss = (): TeamId => (Math.random() < 0.5 ? "A" : "B");
export const defaults: MatchSettings = {
  answerSeconds: D.answerSeconds,
  stealSeconds: D.stealSeconds,
  callFriendBonusSeconds: D.callFriendBonusSeconds,
  tiebreakerSeconds: D.tiebreakerSeconds,
  stealEnabled: true,
  sfxEnabled: true,
  reducedMotion: false,
};
function tie(s: State, q?: MatchQuestion): State {
  const round = (s.tieBreaker?.round ?? 0) + 1;
  const pool = catalog.filter((c) => !s.draft.pickedCategoryIds.includes(c.id));
  const id = pool[(round - 1) % pool.length]?.id ?? "general";
  return {
    ...s,
    phase: "tieBreaker",
    tieBreaker: {
      round,
      currentTeam: s.activeTeam,
      question:
        q ??
        puzzle(id, [6, 2, 3][Math.floor((round - 1) / pool.length) % 3] ?? 6),
      isAnswerRevealed: false,
    },
  };
}
function finish(s: State, q?: MatchQuestion): State {
  const diff = s.teams.A.score - s.teams.B.score;
  return diff
    ? { ...s, phase: "finished", winner: diff > 0 ? "A" : "B" }
    : tie(s, q);
}
export function step(s: State | null, a: GameAction): State | null {
  if (a.type === "START_MATCH") {
    const team = (id: TeamId) => ({
      ...(id === "A" ? a.teamA : a.teamB),
      id,
      score: 0,
      lifelines: { double: false, twoAnswers: false, callFriend: false },
    });
    return {
      matchId: a.matchId,
      teams: { A: team("A"), B: team("B") },
      settings: { ...defaults, ...a.settings },
      phase: "categoryDraft",
      draft: {
        starterTeam: a.starterTeam,
        currentDrafter: a.starterTeam,
        pickedCategoryIds: [],
      },
      activeTeam: a.starterTeam,
      board: [],
      activeCell: null,
      tieBreaker: null,
      winner: null,
      playedCount: 0,
      history: [],
    };
  }
  if (!s) return null;
  const {
    activeTeam: id,
    activeCell: c,
    phase: p,
    teams,
    board,
    playedCount,
    draft,
    tieBreaker: t,
  } = s;
  const team = teams[id],
    next = other(id);
  switch (a.type) {
    case "REMATCH":
      return p === "finished"
        ? step(null, {
            ...a,
            type: "START_MATCH",
            teamA: teams.A,
            teamB: teams.B,
            settings: s.settings,
          })
        : s;
    case "PICK_CATEGORY": {
      if (
        p !== "categoryDraft" ||
        draft.pickedCategoryIds.includes(a.categoryId) ||
        !catalog.some((x) => x.id === a.categoryId && x.isPlayable)
      )
        return s;
      const pickedCategoryIds = [...draft.pickedCategoryIds, a.categoryId],
        full = pickedCategoryIds.length === D.categoriesPerMatch;
      return {
        ...s,
        phase: full ? "board" : p,
        activeTeam: next,
        draft: { ...draft, currentDrafter: next, pickedCategoryIds },
        board: full ? (a.board ?? buildBoard(pickedCategoryIds)) : board,
      };
    }
    case "SELECT_CELL": {
      const cell = board
        .flatMap((x) => x.cells)
        .find((x) => x.cellId === a.cellId && !x.isPlayed);
      if (!cell || p !== "board") return s;
      const { cellId, categoryId, tier, question } = cell;
      return {
        ...s,
        phase: "cellSelected",
        activeCell: {
          cellId,
          categoryId,
          tier,
          question,
          activeLifeline: null,
          bonusSecondsAdded: 0,
          attemptsAllowed: 1,
        },
      };
    }
    case "USE_LIFELINE": {
      const l = a.lifeline;
      if (
        !c ||
        c.activeLifeline ||
        team.lifelines[l] ||
        p !== (l === "double" ? "cellSelected" : "questionActive")
      )
        return s;
      return {
        ...s,
        teams: {
          ...teams,
          [id]: { ...team, lifelines: { ...team.lifelines, [l]: true } },
        },
        activeCell: {
          ...c,
          activeLifeline: l,
          bonusSecondsAdded:
            l === "callFriend" ? s.settings.callFriendBonusSeconds : 0,
          attemptsAllowed: l === "twoAnswers" ? 2 : 1,
        },
      };
    }
    case "SHOW_QUESTION":
      return p === "cellSelected" ? { ...s, phase: "questionActive" } : s;
    case "START_STEAL":
      return p === "questionActive" && s.settings.stealEnabled
        ? { ...s, phase: "stealActive" }
        : s;
    case "TIMER_EXPIRED":
    case "REVEAL_ANSWER":
      if (t && p === "tieBreaker")
        return { ...s, tieBreaker: { ...t, isAnswerRevealed: true } };
      if (
        p === "questionActive" &&
        a.type === "TIMER_EXPIRED" &&
        s.settings.stealEnabled
      )
        return { ...s, phase: "stealActive" };
      return p === "questionActive" || p === "stealActive"
        ? { ...s, phase: "reveal" }
        : s;
    case "AWARD": {
      const to = a.to;
      if (t && p === "tieBreaker" && t.isAnswerRevealed)
        return to === id
          ? { ...s, winner: id, phase: "finished" }
          : to === "none"
            ? tie({ ...s, activeTeam: next })
            : s;
      if (p !== "reveal" || !c) return s;
      const l = c.activeLifeline,
        points =
          to === "none" ? 0 : c.tier * (to === id && l === "double" ? 2 : 1);
      const before = l
        ? {
            ...teams,
            [id]: { ...team, lifelines: { ...team.lifelines, [l]: false } },
          }
        : teams;
      const result: State = {
        ...s,
        history: [
          ...s.history,
          {
            teams: before,
            activeTeam: id,
            board,
            playedCount,
            lastAwardedCellId: c.cellId,
          },
        ],
        phase: "board",
        activeCell: null,
        activeTeam: next,
        playedCount: playedCount + 1,
        teams:
          to === "none"
            ? teams
            : {
                ...teams,
                [to]: { ...teams[to], score: teams[to].score + points },
              },
        board: board.map((col) => ({
          ...col,
          cells: col.cells.map((x) =>
            x.cellId === c.cellId
              ? {
                  ...x,
                  isPlayed: true,
                  awardedTo: to,
                  awardedPoints: points,
                  usedLifeline: l,
                }
              : x,
          ),
        })),
      };
      return result.playedCount === D.totalBoardCells ? finish(result) : result;
    }
    case "UNDO": {
      const last = s.history.at(-1);
      return last &&
        (p === "board" ||
          p === "reveal" ||
          p === "finished" ||
          p === "tieBreaker")
        ? {
            ...s,
            ...last,
            phase: "board",
            activeCell: null,
            tieBreaker: null,
            winner: null,
            history: s.history.slice(0, -1),
          }
        : s;
    }
    case "END_MATCH":
      return p === "board" ? finish(s, a.tieBreakerQuestion) : s;
    case "START_TIEBREAKER":
      return p === "board" && teams.A.score === teams.B.score
        ? tie(s, a.question)
        : s;
    default:
      return assertNever(a);
  }
}
interface Store {
  match: State | null;
  dispatch: (a: GameAction) => void;
  configure: (settings: MatchSettings) => void;
}
export const useMockMatch = create<Store>()(
  persist(
    (set) => ({
      match: null,
      dispatch: (a) => set(({ match }) => ({ match: step(match, a) })),
      configure: (settings) =>
        set(({ match }) => ({ match: match && { ...match, settings } })),
    }),
    { name: "sjl-p2", skipHydration: true },
  ),
);
export type Controls = { s: State; send: Store["dispatch"] };
