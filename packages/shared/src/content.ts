import type { CategoryId, PointTier } from "./constants";

export type QuestionType = "open" | "mcq";

export type QuestionStatus =
  "draft" | "pending_review" | "approved" | "retired";

export type QuestionReviewStatus = QuestionStatus | "rejected";

export type QuestionLanguage = "ar-MSA" | "ar-LY";

export type AdminRole = "owner" | "editor";

export interface MediaAsset {
  readonly id: string;
  readonly url: string;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly altAr: string;
  readonly credit: string | null;
  readonly license: string | null;
}

export interface QuestionSource {
  readonly id: string;
  readonly url: string;
  readonly domain: string;
  readonly title: string;
  readonly publisher: string | null;
  readonly accessedAt: string;
  readonly quote: string | null;
}

export interface CategorySummary {
  readonly id: CategoryId | (string & {});
  readonly packId: string;
  readonly nameAr: string;
  readonly descriptionAr: string;
  readonly coverMediaUrl: string | null;
  readonly coverAltAr: string | null;
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly approvedCounts: {
    readonly total: number;
    readonly tier200: number;
    readonly tier400: number;
    readonly tier600: number;
  };
  /** True iff category has >= 6 approved questions (>= 2 per tier). */
  readonly isPlayable: boolean;
}

export interface MatchQuestion {
  readonly id: string;
  readonly categoryId: string;
  readonly tier: PointTier;
  readonly type: QuestionType;
  readonly promptText: string;
  readonly mediaUrl: string | null;
  readonly mediaAltAr: string | null;
  readonly answerText: string;
  readonly acceptableAnswers: readonly string[];
  readonly explanation: string | null;
  readonly options: readonly string[] | null;
  readonly language: QuestionLanguage;
}

export interface AdminQuestionRecord extends MatchQuestion {
  readonly status: QuestionStatus;
  readonly difficultyRationale: string | null;
  readonly tags: readonly string[];
  readonly timeSensitive: boolean;
  readonly asOf: string | null;
  readonly sources: readonly QuestionSource[];
  readonly verifiedBy: string | null;
  readonly verifiedAt: string | null;
  readonly createdBy: string | null;
  readonly reviewedBy: string | null;
  readonly createdAt: string;
}

export interface AdminUserSummary {
  readonly id: string;
  readonly email: string;
  readonly role: AdminRole;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
}

export interface AdminAuditEntry {
  readonly id: string;
  readonly adminUserId: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly diffSummary: string;
  readonly createdAt: string;
}
