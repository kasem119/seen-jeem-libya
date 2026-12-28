import type {
  AdminAuditEntry,
  AdminQuestionRecord,
  AdminUserSummary,
  CategorySummary,
  MatchQuestion,
  MediaAsset,
} from "./content";

export interface ApiErrorBody {
  readonly code: string;
  readonly message: string;
  readonly details?: Record<string, unknown>;
}

export type ApiResponse<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: ApiErrorBody };

export interface CatalogCategoriesData {
  readonly categories: readonly CategorySummary[];
}

export interface MatchPoolRequest {
  readonly categoryIds: readonly string[];
  readonly playedQuestionIds?: readonly string[];
  readonly seed?: string;
}

export interface MatchPoolCategoryBundle {
  readonly categoryId: string;
  readonly nameAr: string;
  readonly coverMediaUrl: string | null;
  readonly questions: readonly MatchQuestion[];
}

export interface MatchPoolData {
  readonly categories: readonly MatchPoolCategoryBundle[];
  readonly reserveTieBreakerQuestions: readonly MatchQuestion[];
}

export interface HealthData {
  readonly status: "ok" | "degraded";
  readonly db: boolean;
  readonly r2: boolean;
  readonly timestamp: string;
}

export interface AdminSessionData {
  readonly user: AdminUserSummary;
}

export interface AdminQuestionsListData {
  readonly questions: readonly AdminQuestionRecord[];
  readonly total: number;
}

export interface AdminMediaUploadData {
  readonly media: MediaAsset;
}

export interface AdminAuditListData {
  readonly entries: readonly AdminAuditEntry[];
  readonly total: number;
}
