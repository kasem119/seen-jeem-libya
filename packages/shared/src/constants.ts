export const GAME_DEFAULTS = {
  answerSeconds: 60,
  stealSeconds: 15,
  callFriendBonusSeconds: 30,
  tiebreakerSeconds: 30,
  stealEnabled: true,
  sfxEnabled: true,
  tierPoints: [200, 400, 600] as const,
  categoriesPerMatch: 6,
  cellsPerCategory: 6,
  cellsPerTierPerCategory: 2,
  totalBoardCells: 36,
  minApprovedQuestionsPerCategory: 6,
} as const;

export const POINT_TIERS = [200, 400, 600] as const;
export type PointTier = (typeof POINT_TIERS)[number];

export const TEAM_IDS = ["A", "B"] as const;
export type TeamId = (typeof TEAM_IDS)[number];

export const LIFELINE_TYPES = ["double", "callFriend", "twoAnswers"] as const;
export type LifelineType = (typeof LIFELINE_TYPES)[number];

export const TEAM_COLOR_TOKENS = [
  "turquoise",
  "amber",
  "cobalt",
  "emerald",
  "coral",
  "violet",
] as const;
export type TeamColorToken = (typeof TEAM_COLOR_TOKENS)[number];

export const CATEGORY_IDS = [
  "lib-history",
  "lib-geography",
  "football",
  "lib-proverbs",
  "lib-cuisine",
  "art-nostalgia",
  "general",
  "islamic",
  "science-tech",
  "landmarks-pictures",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];
