import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  AdminAuditEntry,
  AdminRole,
  AdminUserSummary,
  CategorySummary,
  MatchQuestion,
  PointTier,
  QuestionLanguage,
  QuestionReviewStatus,
  QuestionType,
} from "@sjl/shared";
import { GAME_DEFAULTS } from "@sjl/shared";
import type { SjlDatabase } from "./client";
import {
  adminAuditLog,
  adminUsers,
  categories,
  media,
  packs,
  questionSources,
  questions,
} from "./schema";

function safeParseStringArray(raw: string | null): readonly string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function toLanguage(raw: string): QuestionLanguage {
  return raw === "ly-dialect" || raw === "ar-LY" ? "ar-LY" : "ar-MSA";
}

function toPointTier(raw: number): PointTier {
  if (raw === 200 || raw === 400 || raw === 600) {
    return raw;
  }
  return 200;
}

function toQuestionType(raw: string): QuestionType {
  return raw === "mcq" ? "mcq" : "open";
}

export async function listPlayableCategories(
  db: SjlDatabase,
): Promise<readonly CategorySummary[]> {
  const categoryRows = await db
    .select({
      id: categories.id,
      packId: categories.packId,
      nameAr: categories.nameAr,
      descriptionAr: categories.descriptionAr,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
      coverR2Key: media.r2Key,
      coverAltAr: media.altAr,
    })
    .from(categories)
    .leftJoin(media, eq(categories.coverMediaId, media.id))
    .where(eq(categories.isActive, true))
    .orderBy(categories.sortOrder);

  const countRows = await db
    .select({
      categoryId: questions.categoryId,
      tier: questions.tier,
      count: sql<number>`count(*)`,
    })
    .from(questions)
    .where(eq(questions.status, "approved"))
    .groupBy(questions.categoryId, questions.tier);

  const countsByCategory = new Map<
    string,
    { tier200: number; tier400: number; tier600: number }
  >();

  for (const row of countRows) {
    const entry = countsByCategory.get(row.categoryId) ?? {
      tier200: 0,
      tier400: 0,
      tier600: 0,
    };
    if (row.tier === 200) entry.tier200 = Number(row.count);
    if (row.tier === 400) entry.tier400 = Number(row.count);
    if (row.tier === 600) entry.tier600 = Number(row.count);
    countsByCategory.set(row.categoryId, entry);
  }

  return categoryRows.map((cat) => {
    const counts = countsByCategory.get(cat.id) ?? {
      tier200: 0,
      tier400: 0,
      tier600: 0,
    };
    const total = counts.tier200 + counts.tier400 + counts.tier600;
    const isPlayable =
      total >= GAME_DEFAULTS.minApprovedQuestionsPerCategory &&
      counts.tier200 >= GAME_DEFAULTS.cellsPerTierPerCategory &&
      counts.tier400 >= GAME_DEFAULTS.cellsPerTierPerCategory &&
      counts.tier600 >= GAME_DEFAULTS.cellsPerTierPerCategory;

    return {
      id: cat.id,
      packId: cat.packId,
      nameAr: cat.nameAr,
      descriptionAr: cat.descriptionAr,
      coverMediaUrl: cat.coverR2Key ? `/api/media/${cat.coverR2Key}` : null,
      coverAltAr: cat.coverAltAr ?? null,
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
      approvedCounts: {
        total,
        tier200: counts.tier200,
        tier400: counts.tier400,
        tier600: counts.tier600,
      },
      isPlayable,
    };
  });
}

export async function getApprovedQuestionsByCategories(
  db: SjlDatabase,
  categoryIds: readonly string[],
): Promise<readonly MatchQuestion[]> {
  if (categoryIds.length === 0) return [];

  const rows = await db
    .select({
      id: questions.id,
      categoryId: questions.categoryId,
      tier: questions.tier,
      type: questions.type,
      promptText: questions.promptText,
      answerText: questions.answerText,
      acceptableJson: questions.acceptableJson,
      explanation: questions.explanation,
      optionsJson: questions.optionsJson,
      language: questions.language,
      mediaR2Key: media.r2Key,
      mediaAltAr: media.altAr,
    })
    .from(questions)
    .leftJoin(media, eq(questions.mediaId, media.id))
    .where(
      and(
        eq(questions.status, "approved"),
        inArray(questions.categoryId, [...categoryIds]),
      ),
    );

  return rows.map((row) => ({
    id: row.id,
    categoryId: row.categoryId,
    tier: toPointTier(row.tier),
    type: toQuestionType(row.type),
    promptText: row.promptText,
    mediaUrl: row.mediaR2Key ? `/api/media/${row.mediaR2Key}` : null,
    mediaAltAr: row.mediaAltAr ?? null,
    answerText: row.answerText,
    acceptableAnswers: safeParseStringArray(row.acceptableJson),
    explanation: row.explanation ?? null,
    options: row.optionsJson ? safeParseStringArray(row.optionsJson) : null,
    language: toLanguage(row.language),
  }));
}

export async function findAdminUserByEmail(
  db: SjlDatabase,
  email: string,
): Promise<{
  readonly id: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: AdminRole;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
} | null> {
  const rows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, email.trim().toLowerCase()))
    .limit(1);

  const user = rows[0];
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role === "owner" ? "owner" : "editor",
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

export async function findAdminUserById(
  db: SjlDatabase,
  id: string,
): Promise<AdminUserSummary | null> {
  const rows = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, id))
    .limit(1);

  const user = rows[0];
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    role: user.role === "owner" ? "owner" : "editor",
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}

export async function updateAdminLastLogin(
  db: SjlDatabase,
  userId: string,
  isoTimestamp: string,
): Promise<void> {
  await db
    .update(adminUsers)
    .set({ lastLoginAt: isoTimestamp })
    .where(eq(adminUsers.id, userId));
}

export async function appendAuditLog(
  db: SjlDatabase,
  entry: Omit<AdminAuditEntry, "createdAt"> & { readonly createdAt?: string },
): Promise<void> {
  await db.insert(adminAuditLog).values({
    id: entry.id,
    adminUserId: entry.adminUserId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    diffSummary: entry.diffSummary,
    createdAt: entry.createdAt ?? new Date().toISOString(),
  });
}

export async function listAuditLog(
  db: SjlDatabase,
  limit = 50,
): Promise<readonly AdminAuditEntry[]> {
  return db
    .select()
    .from(adminAuditLog)
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(limit);
}

export async function updateQuestionStatus(
  db: SjlDatabase,
  params: {
    readonly questionId: string;
    readonly status: QuestionReviewStatus;
    readonly reviewedBy: string;
  },
): Promise<boolean> {
  const existing = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.id, params.questionId))
    .limit(1);

  if (existing.length === 0) return false;

  await db
    .update(questions)
    .set({
      status: params.status,
      reviewedBy: params.reviewedBy,
    })
    .where(eq(questions.id, params.questionId));

  return true;
}

export async function ensureLaunchPackAndCategories(
  db: SjlDatabase,
  launchCategories: readonly {
    readonly id: string;
    readonly nameAr: string;
    readonly descriptionAr: string;
    readonly sortOrder: number;
  }[],
): Promise<void> {
  await db
    .insert(packs)
    .values({
      id: "pack-launch-free",
      nameAr: "الباقة الليبية الأساسية",
      isFree: true,
      priceMinor: 0,
      currency: "LYD",
      status: "active",
    })
    .onConflictDoNothing();

  for (const cat of launchCategories) {
    await db
      .insert(categories)
      .values({
        id: cat.id,
        packId: "pack-launch-free",
        nameAr: cat.nameAr,
        descriptionAr: cat.descriptionAr,
        sortOrder: cat.sortOrder,
        isActive: true,
      })
      .onConflictDoNothing();
  }
}

export async function listAdminQuestions(
  db: SjlDatabase,
  filters?: {
    readonly categoryId?: string;
    readonly status?: QuestionReviewStatus;
  },
) {
  const conditions = [];
  if (filters?.categoryId) {
    conditions.push(eq(questions.categoryId, filters.categoryId));
  }
  if (filters?.status) {
    conditions.push(eq(questions.status, filters.status));
  }

  const baseQuery = db
    .select()
    .from(questions)
    .orderBy(desc(questions.createdAt));

  const rows =
    conditions.length > 0
      ? await baseQuery.where(and(...conditions))
      : await baseQuery;

  if (rows.length === 0) {
    return [];
  }

  const allSources = await db
    .select()
    .from(questionSources)
    .where(
      inArray(
        questionSources.questionId,
        rows.map((r) => r.id),
      ),
    );
  const sourcesByQuestion = new Map<
    string,
    {
      readonly id: string;
      readonly url: string;
      readonly domain: string;
      readonly title: string;
      readonly publisher: string | null;
      readonly accessedAt: string;
      readonly quote: string | null;
    }[]
  >();

  for (const src of allSources) {
    const list = sourcesByQuestion.get(src.questionId) ?? [];
    list.push({
      id: src.id,
      url: src.url,
      domain: src.domain,
      title: src.title,
      publisher: src.publisher ?? null,
      accessedAt: src.accessedAt,
      quote: src.quote ?? null,
    });
    sourcesByQuestion.set(src.questionId, list);
  }

  return rows.map((row) => {
    const acceptableAnswers = safeParseStringArray(row.acceptableJson);
    const tags = safeParseStringArray(row.tagsJson);
    const options = row.optionsJson
      ? safeParseStringArray(row.optionsJson)
      : null;
    return {
      ...row,
      acceptableAnswers,
      altAnswers: acceptableAnswers,
      tags,
      options,
      sources: sourcesByQuestion.get(row.id) ?? [],
    };
  });
}

export async function categoryExists(
  db: SjlDatabase,
  categoryId: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);
  return rows.length > 0;
}

export async function findQuestionStatusById(
  db: SjlDatabase,
  questionId: string,
): Promise<{
  readonly id: string;
  readonly status: QuestionReviewStatus;
} | null> {
  const rows = await db
    .select({ id: questions.id, status: questions.status })
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const raw = row.status;
  const status: QuestionReviewStatus =
    raw === "draft" ||
    raw === "pending_review" ||
    raw === "approved" ||
    raw === "rejected" ||
    raw === "retired"
      ? raw
      : "pending_review";
  return { id: row.id, status };
}

export async function updateAdminQuestion(
  db: SjlDatabase,
  questionId: string,
  patch: {
    readonly categoryId?: string;
    readonly tier?: PointTier;
    readonly promptText?: string;
    readonly answerText?: string;
    readonly acceptableAnswers?: readonly string[];
    readonly explanation?: string | null;
    readonly tags?: readonly string[];
    readonly mediaId?: string | null;
    readonly status?: QuestionReviewStatus;
    readonly reviewedBy?: string | null;
    readonly sources?: readonly {
      readonly id: string;
      readonly url: string;
      readonly domain: string;
      readonly title: string;
      readonly publisher: string | null;
      readonly accessedAt: string;
      readonly quote: string | null;
    }[];
  },
): Promise<boolean> {
  const existing = await db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1);

  if (existing.length === 0) return false;

  const updates: Partial<typeof questions.$inferInsert> = {};
  if (patch.categoryId !== undefined) updates.categoryId = patch.categoryId;
  if (patch.tier !== undefined) updates.tier = patch.tier;
  if (patch.promptText !== undefined) updates.promptText = patch.promptText;
  if (patch.answerText !== undefined) updates.answerText = patch.answerText;
  if (patch.acceptableAnswers !== undefined) {
    updates.acceptableJson = JSON.stringify(patch.acceptableAnswers);
  }
  if (patch.explanation !== undefined) updates.explanation = patch.explanation;
  if (patch.tags !== undefined) updates.tagsJson = JSON.stringify(patch.tags);
  if (patch.mediaId !== undefined) updates.mediaId = patch.mediaId;
  if (patch.status !== undefined) updates.status = patch.status;
  if (patch.reviewedBy !== undefined) updates.reviewedBy = patch.reviewedBy;

  if (Object.keys(updates).length > 0) {
    await db.update(questions).set(updates).where(eq(questions.id, questionId));
  }

  if (patch.sources !== undefined) {
    await db
      .delete(questionSources)
      .where(eq(questionSources.questionId, questionId));
    for (const src of patch.sources) {
      await db.insert(questionSources).values({
        id: src.id,
        questionId,
        url: src.url,
        domain: src.domain,
        title: src.title,
        publisher: src.publisher,
        accessedAt: src.accessedAt,
        quote: src.quote,
      });
    }
  }

  return true;
}

export async function insertQuestionWithSources(
  db: SjlDatabase,
  params: {
    readonly id: string;
    readonly categoryId: string;
    readonly tier: PointTier;
    readonly type: QuestionType;
    readonly promptText: string;
    readonly answerText: string;
    readonly acceptableAnswers: readonly string[];
    readonly explanation: string | null;
    readonly language: string;
    readonly difficultyRationale: string;
    readonly tags: readonly string[];
    readonly timeSensitive: boolean;
    readonly asOf: string | null;
    readonly status: QuestionReviewStatus;
    readonly createdBy: string;
    readonly createdAt: string;
    readonly sources: readonly {
      readonly id: string;
      readonly url: string;
      readonly domain: string;
      readonly title: string;
      readonly publisher: string | null;
      readonly accessedAt: string;
      readonly quote: string | null;
    }[];
  },
): Promise<void> {
  await db
    .insert(questions)
    .values({
      id: params.id,
      categoryId: params.categoryId,
      tier: params.tier,
      type: params.type,
      promptText: params.promptText,
      answerText: params.answerText,
      acceptableJson: JSON.stringify(params.acceptableAnswers),
      explanation: params.explanation,
      language: params.language,
      difficultyRationale: params.difficultyRationale,
      tagsJson: JSON.stringify(params.tags),
      timeSensitive: params.timeSensitive,
      asOf: params.asOf,
      status: params.status,
      createdBy: params.createdBy,
      createdAt: params.createdAt,
    })
    .onConflictDoNothing();

  for (const src of params.sources) {
    await db
      .insert(questionSources)
      .values({
        id: src.id,
        questionId: params.id,
        url: src.url,
        domain: src.domain,
        title: src.title,
        publisher: src.publisher,
        accessedAt: src.accessedAt,
        quote: src.quote,
      })
      .onConflictDoNothing();
  }
}

export async function listAllAdminCategories(db: SjlDatabase) {
  const rows = await db
    .select({
      id: categories.id,
      packId: categories.packId,
      nameAr: categories.nameAr,
      descriptionAr: categories.descriptionAr,
      coverMediaId: categories.coverMediaId,
      coverR2Key: media.r2Key,
      sortOrder: categories.sortOrder,
      isActive: categories.isActive,
    })
    .from(categories)
    .leftJoin(media, eq(categories.coverMediaId, media.id))
    .orderBy(categories.sortOrder);

  return rows.map((row) => ({
    id: row.id,
    packId: row.packId,
    nameAr: row.nameAr,
    descriptionAr: row.descriptionAr,
    coverMediaId: row.coverMediaId,
    coverMediaUrl: row.coverR2Key ? `/api/media/${row.coverR2Key}` : null,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  }));
}

export async function upsertAdminCategory(
  db: SjlDatabase,
  input: {
    readonly id: string;
    readonly packId?: string;
    readonly nameAr: string;
    readonly descriptionAr: string;
    readonly coverMediaId?: string | null;
    readonly sortOrder: number;
    readonly isActive: boolean;
  },
): Promise<void> {
  const packId = input.packId ?? "pack-launch-free";
  await db
    .insert(packs)
    .values({
      id: packId,
      nameAr: "الباقة الليبية الأساسية",
      isFree: true,
      priceMinor: 0,
      currency: "LYD",
      status: "active",
    })
    .onConflictDoNothing();

  await db
    .insert(categories)
    .values({
      id: input.id,
      packId,
      nameAr: input.nameAr,
      descriptionAr: input.descriptionAr,
      coverMediaId: input.coverMediaId ?? null,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    })
    .onConflictDoUpdate({
      target: categories.id,
      set: {
        nameAr: input.nameAr,
        descriptionAr: input.descriptionAr,
        coverMediaId: input.coverMediaId ?? null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      },
    });
}

export async function setCategoryActive(
  db: SjlDatabase,
  categoryId: string,
  isActive: boolean,
): Promise<boolean> {
  const existing = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);
  if (existing.length === 0) return false;

  await db
    .update(categories)
    .set({ isActive })
    .where(eq(categories.id, categoryId));
  return true;
}

export async function insertMediaRecord(
  db: SjlDatabase,
  record: {
    readonly id: string;
    readonly r2Key: string;
    readonly mimeType: string;
    readonly byteSize: number;
    readonly altAr: string;
    readonly credit: string | null;
    readonly license: string | null;
    readonly createdAt: string;
  },
): Promise<void> {
  await db.insert(media).values(record);
}

export async function listMediaRecords(db: SjlDatabase, limit = 100) {
  return db.select().from(media).orderBy(desc(media.createdAt)).limit(limit);
}
