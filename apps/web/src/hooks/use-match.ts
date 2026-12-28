import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  buildBoardFromPool,
  createDefaultSettings,
  createInitialMatchState,
  otherTeam,
  reduceMatchState,
  selectTieBreakerQuestion,
} from "@sjl/game-engine";
import type {
  GameAction,
  MatchState,
  MatchQuestion,
  MatchSettings,
  TeamId,
  MatchPoolData,
} from "@sjl/shared";
import { demoPool } from "../components/game/samples";
import { ar } from "../components/game/copy-ar";
export const defaults = createDefaultSettings();
export const other = otherTeam;
export const toss = (): TeamId => (Math.random() < 0.5 ? "A" : "B");
export type Controls = { s: MatchState; send: (a: GameAction) => void };
interface Store {
  match: MatchState | null;
  playedQuestionIds: string[];
  reserveTieBreakerQuestions: readonly MatchQuestion[];
  used: string[];
  error: string;
  demo: boolean;
  localTie: boolean;
  dispatch: (a: GameAction) => boolean;
  configure: (settings: MatchSettings) => void;
  completeDraft: (id: string, pool: MatchPoolData) => boolean;
}
export const useMatch = create<Store>()(
  persist(
    (set, get) => ({
      match: null,
      error: "",
      demo: false,
      localTie: false,
      playedQuestionIds: [],
      used: [],
      reserveTieBreakerQuestions: [],
      configure: (settings) =>
        set(({ match }) => ({ match: match && { ...match, settings } })),
      completeDraft: (categoryId, pool) => {
        const { match, playedQuestionIds } = get();
        if (!match || match.phase !== "categoryDraft") return false;
        const ids = [...match.draft.pickedCategoryIds, categoryId];
        const categories = ids.flatMap((id) =>
          pool.categories.filter((c) => c.categoryId === id),
        );
        if (new Set(categories.map((c) => c.categoryId)).size !== 6)
          return false;
        const board = buildBoardFromPool({
          categories,
          seed: match.matchId,
          playedQuestionIds,
        });
        if (!board.ok) return false;
        const result = reduceMatchState(match, {
          type: "PICK_CATEGORY",
          categoryId,
          board: board.value,
        });
        if (!result.ok) return false;
        set({
          match: result.value,
          error: "",
          reserveTieBreakerQuestions: [
            ...pool.reserveTieBreakerQuestions,
            ...categories.flatMap((c) =>
              c.questions.filter((q) => q.tier === 400),
            ),
          ],
        });
        return true;
      },
      dispatch: (a) => {
        const current = get();
        const fresh = a.type === "START_MATCH" || a.type === "REMATCH";
        const state =
          a.type === "START_MATCH"
            ? createInitialMatchState(a.matchId)
            : current.match;
        if (!state) return false;
        const fail = () => {
          set({ error: ar.engineError });
          return false;
        };
        const nextTie =
          state.phase === "tieBreaker" && a.type === "AWARD" && a.to === "none";
        const result = reduceMatchState(state, a);
        if (!result.ok) return fail();
        let match = result.value;
        const used = fresh ? [] : [...current.used],
          played = new Set(current.playedQuestionIds);
        let localTie = fresh ? false : current.localTie;
        if (a.type === "AWARD" && state.activeCell)
          played.add(state.activeCell.question.id);
        if (match.phase === "tieBreaker" && (!match.tieBreaker || nextTie)) {
          // START_TIEBREAKER advances both the team and round. Apply it to the prior round on a miss.
          const base = nextTie ? state : match;
          const pool = current.reserveTieBreakerQuestions;
          let question =
            selectTieBreakerQuestion(base, pool, [...played, ...used]) ??
            selectTieBreakerQuestion(base, pool, used);
          if (!question) {
            const fallback = demoPool(
              base.draft.pickedCategoryIds,
            ).reserveTieBreakerQuestions;
            question =
              selectTieBreakerQuestion(base, fallback, used) ??
              selectTieBreakerQuestion(
                base,
                fallback,
                base.tieBreaker ? [base.tieBreaker.question.id] : [],
              );
            localTie = !current.demo;
          }
          if (!question) return fail();
          const started = reduceMatchState(base, {
            type: "START_TIEBREAKER",
            question,
          });
          if (!started.ok) return fail();
          match = started.value;
          used.push(question.id);
          played.add(question.id);
        }
        set({
          match,
          used,
          localTie,
          error: "",
          playedQuestionIds: [...played],
          ...(fresh ? { demo: false, reserveTieBreakerQuestions: [] } : {}),
        });
        return true;
      },
    }),
    { name: "sjl-p3", skipHydration: true },
  ),
);
