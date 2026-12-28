export {
  GAME_DEFAULTS,
  LIFELINE_TYPES,
  POINT_TIERS,
  TEAM_IDS,
  assertNever,
  err,
  ok,
} from "@sjl/shared";
export type {
  ActiveCellState,
  AwardRecipient,
  BoardCell,
  BoardColumn,
  DraftState,
  EngineError,
  EngineErrorCode,
  GameAction,
  LifelineType,
  MatchHistorySnapshot,
  MatchPhase,
  MatchQuestion,
  MatchSettings,
  MatchState,
  PointTier,
  Result,
  Team,
  TeamColorToken,
  TeamId,
  TeamLifelines,
  TieBreakerState,
} from "@sjl/shared";

export {
  buildBoardFromPool,
  createDefaultSettings,
  createInitialMatchState,
  createTeam,
  otherTeam,
  type BuildBoardOptions,
  type CategoryPoolInput,
} from "./state";
export { reduceMatchState } from "./reducer";
export {
  canUseLifeline,
  getActiveTeam,
  getEffectiveQuestionSeconds,
  getOpposingTeam,
  getRemainingCellsCount,
  selectTieBreakerQuestion,
} from "./selectors";
