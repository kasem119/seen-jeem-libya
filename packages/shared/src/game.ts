import type {
  LifelineType,
  PointTier,
  TeamColorToken,
  TeamId,
} from "./constants";
import type { MatchQuestion } from "./content";

export interface TeamLifelines {
  readonly double: boolean;
  readonly callFriend: boolean;
  readonly twoAnswers: boolean;
}

export interface Team {
  readonly id: TeamId;
  readonly name: string;
  readonly color: TeamColorToken;
  readonly score: number;
  readonly lifelines: TeamLifelines;
}

export interface MatchSettings {
  readonly answerSeconds: number;
  readonly stealSeconds: number;
  readonly callFriendBonusSeconds: number;
  readonly tiebreakerSeconds: number;
  readonly stealEnabled: boolean;
  readonly sfxEnabled: boolean;
  readonly reducedMotion: boolean;
}

export type MatchPhase =
  | "setup"
  | "categoryDraft"
  | "board"
  | "cellSelected"
  | "questionActive"
  | "stealActive"
  | "reveal"
  | "tieBreaker"
  | "finished";

export interface BoardCell {
  readonly cellId: string;
  readonly categoryId: string;
  readonly tier: PointTier;
  /** 0 or 1 within a category's tier pair (two cells per tier). */
  readonly slotIndex: 0 | 1;
  readonly question: MatchQuestion;
  readonly isPlayed: boolean;
  readonly awardedTo: TeamId | "none" | null;
  readonly awardedPoints: number;
  readonly usedLifeline: LifelineType | null;
}

export interface BoardColumn {
  readonly categoryId: string;
  readonly nameAr: string;
  readonly coverMediaUrl: string | null;
  /** Always 6 cells ordered: 200, 200, 400, 400, 600, 600. */
  readonly cells: readonly BoardCell[];
}

export interface ActiveCellState {
  readonly cellId: string;
  readonly categoryId: string;
  readonly tier: PointTier;
  readonly question: MatchQuestion;
  readonly activeLifeline: LifelineType | null;
  readonly bonusSecondsAdded: number;
  readonly attemptsAllowed: 1 | 2;
}

export interface TieBreakerState {
  readonly round: number;
  readonly currentTeam: TeamId;
  readonly question: MatchQuestion;
  readonly isAnswerRevealed: boolean;
}

export interface DraftState {
  readonly starterTeam: TeamId;
  readonly currentDrafter: TeamId;
  readonly pickedCategoryIds: readonly string[];
}

export interface MatchHistorySnapshot {
  readonly teams: Readonly<Record<TeamId, Team>>;
  readonly activeTeam: TeamId;
  readonly board: readonly BoardColumn[];
  readonly playedCount: number;
  readonly lastAwardedCellId: string;
}

export interface MatchState {
  readonly matchId: string;
  readonly phase: MatchPhase;
  readonly settings: MatchSettings;
  readonly teams: Readonly<Record<TeamId, Team>>;
  readonly activeTeam: TeamId;
  readonly draft: DraftState;
  readonly board: readonly BoardColumn[];
  readonly activeCell: ActiveCellState | null;
  readonly tieBreaker: TieBreakerState | null;
  readonly winner: TeamId | null;
  readonly playedCount: number;
  readonly history: readonly MatchHistorySnapshot[];
}

export type AwardRecipient = TeamId | "none";

export type GameAction =
  | {
      readonly type: "START_MATCH";
      readonly matchId: string;
      readonly teamA: { readonly name: string; readonly color: TeamColorToken };
      readonly teamB: { readonly name: string; readonly color: TeamColorToken };
      readonly starterTeam: TeamId;
      readonly settings?: Partial<MatchSettings>;
    }
  | {
      readonly type: "PICK_CATEGORY";
      readonly categoryId: string;
      /** Provided when the 6th category completes the draft and builds the board. */
      readonly board?: readonly BoardColumn[];
    }
  | { readonly type: "SELECT_CELL"; readonly cellId: string }
  | { readonly type: "USE_LIFELINE"; readonly lifeline: LifelineType }
  | { readonly type: "SHOW_QUESTION" }
  | { readonly type: "TIMER_EXPIRED" }
  | { readonly type: "START_STEAL" }
  | { readonly type: "REVEAL_ANSWER" }
  | { readonly type: "AWARD"; readonly to: AwardRecipient }
  | { readonly type: "UNDO" }
  | { readonly type: "END_MATCH"; readonly tieBreakerQuestion?: MatchQuestion }
  | { readonly type: "START_TIEBREAKER"; readonly question: MatchQuestion }
  | {
      readonly type: "REMATCH";
      readonly matchId: string;
      readonly starterTeam: TeamId;
    };

export type EngineErrorCode =
  | "INVALID_PHASE"
  | "DUPLICATE_CATEGORY"
  | "DRAFT_COMPLETE"
  | "MISSING_BOARD"
  | "CELL_NOT_FOUND"
  | "CELL_ALREADY_PLAYED"
  | "LIFELINE_ALREADY_USED"
  | "LIFELINE_LIMIT_PER_QUESTION"
  | "LIFELINE_INVALID_PHASE"
  | "STEAL_DISABLED"
  | "NOTHING_TO_UNDO"
  | "MISSING_TIEBREAKER_QUESTION";

export interface EngineError {
  readonly code: EngineErrorCode;
  readonly message: string;
}
