import { z } from "zod";
import { normalizeDomain, questionSchema } from "@sjl/content-schema";
import {
  appendAuditLog,
  categoryExists,
  findQuestionStatusById,
  insertQuestionWithSources,
  listAdminQuestions,
} from "@sjl/db";
import type { QuestionReviewStatus } from "@sjl/shared";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const statusQuerySchema = z
  .enum(["draft", "pending_review", "approved", "rejected", "retired"])
  .optional();

export async function GET(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const categoryId = url.searchParams.get("categoryId") ?? undefined;
  const parsedStatus = statusQuerySchema.safeParse(
    url.searchParams.get("status") ?? undefined,
  );
  if (!parsedStatus.success) {
    return jsonError("INVALID_STATUS", "Invalid status filter.", 400);
  }

  const filters: {
    categoryId?: string;
    status?: QuestionReviewStatus;
  } = {};
  if (categoryId) filters.categoryId = categoryId;
  if (parsedStatus.data) filters.status = parsedStatus.data;

  const rows = await listAdminQuestions(db, filters);
  return jsonOk({ questions: rows, total: rows.length });
}

export async function POST(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = questionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", "Invalid question payload.", 400, {
      issues: parsed.error.issues,
    });
  }

  const q = parsed.data;
  if (
    guard.session.role !== "owner" &&
    (q.status === "approved" || q.status === "retired")
  ) {
    return jsonError(
      "FORBIDDEN",
      "Only owner role can create approved or retired questions.",
      403,
    );
  }

  const hasCategory = await categoryExists(db, q.categoryId);
  if (!hasCategory) {
    return jsonError(
      "UNKNOWN_CATEGORY",
      `Category ${q.categoryId} does not exist.`,
      400,
    );
  }

  const existing = await findQuestionStatusById(db, q.id);
  if (existing) {
    return jsonError(
      "DUPLICATE_QUESTION_ID",
      `Question ${q.id} already exists.`,
      409,
    );
  }

  const normalizedStatus: QuestionReviewStatus = q.status;

  await insertQuestionWithSources(db, {
    id: q.id,
    categoryId: q.categoryId,
    tier: q.tier,
    type: q.type,
    promptText: q.prompt.text,
    answerText: q.answer.text,
    acceptableAnswers: q.answer.acceptable ?? [],
    explanation: q.answer.explanation || null,
    language: q.language === "ly-dialect" ? "ar-LY" : "ar-MSA",
    difficultyRationale: q.difficultyRationale,
    tags: q.tags ?? [],
    timeSensitive: q.timeSensitive,
    asOf: q.asOf ?? null,
    status: normalizedStatus,
    createdBy: guard.session.email,
    createdAt: q.createdAt,
    sources: q.sources.map((s, idx) => ({
      id: `${q.id}-src-${idx + 1}`,
      url: s.url,
      domain: normalizeDomain(s.url),
      title: s.title,
      publisher: s.publisher,
      accessedAt: s.accessedAt,
      quote: s.quote,
    })),
  });

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: "create_question",
    entityType: "question",
    entityId: q.id,
    diffSummary: `Created question ${q.id} (${q.categoryId}, tier ${q.tier}, status ${normalizedStatus})`,
  });

  return jsonOk({ id: q.id, status: normalizedStatus }, 201);
}
