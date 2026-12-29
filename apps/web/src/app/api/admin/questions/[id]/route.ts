import { z } from "zod";
import {
  categoryIdSchema,
  normalizeDomain,
  questionSourceSchema,
} from "@sjl/content-schema";
import {
  appendAuditLog,
  categoryExists,
  findQuestionStatusById,
  updateAdminQuestion,
} from "@sjl/db";
import type { PointTier, QuestionReviewStatus } from "@sjl/shared";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const editQuestionSchema = z
  .object({
    categoryId: categoryIdSchema.optional(),
    tier: z.union([z.literal(200), z.literal(400), z.literal(600)]).optional(),
    promptText: z.string().min(5).max(140).optional(),
    answerText: z.string().min(1).max(120).optional(),
    acceptableAnswers: z.array(z.string().min(1)).optional(),
    altAnswers: z.array(z.string().min(1)).optional(),
    explanation: z.string().max(300).nullable().optional(),
    tags: z.array(z.string().min(1)).optional(),
    mediaId: z.string().min(1).nullable().optional(),
    sources: z.array(questionSourceSchema).min(2).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.sources) {
      const domains = new Set(val.sources.map((s) => normalizeDomain(s.url)));
      if (domains.size < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Sources must come from at least 2 distinct domains.",
          path: ["sources"],
        });
      }
    }
  });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = editQuestionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid question edit payload.",
      400,
      {
        issues: parsed.error.issues,
      },
    );
  }

  const { id } = await context.params;
  const data = parsed.data;

  if (data.categoryId !== undefined) {
    const hasCategory = await categoryExists(db, data.categoryId);
    if (!hasCategory) {
      return jsonError(
        "UNKNOWN_CATEGORY",
        `Category ${data.categoryId} does not exist.`,
        400,
      );
    }
  }

  const existing = await findQuestionStatusById(db, id);
  if (!existing) {
    return jsonError("NOT_FOUND", `Question ${id} not found.`, 404);
  }

  // Human publishing gate (H-02): if an editor modifies an already approved question,
  // automatically transition its status back to pending_review so an owner must re-approve.
  const autoDemoted =
    guard.session.role !== "owner" && existing.status === "approved";
  const nextStatus: QuestionReviewStatus = autoDemoted
    ? "pending_review"
    : existing.status;

  const acceptableAnswers = data.acceptableAnswers ?? data.altAnswers;

  const patch: Parameters<typeof updateAdminQuestion>[2] = {
    ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
    ...(data.tier !== undefined ? { tier: data.tier as PointTier } : {}),
    ...(data.promptText !== undefined ? { promptText: data.promptText } : {}),
    ...(data.answerText !== undefined ? { answerText: data.answerText } : {}),
    ...(acceptableAnswers !== undefined ? { acceptableAnswers } : {}),
    ...(data.explanation !== undefined
      ? { explanation: data.explanation }
      : {}),
    ...(data.tags !== undefined ? { tags: data.tags } : {}),
    ...(data.mediaId !== undefined ? { mediaId: data.mediaId } : {}),
    ...(autoDemoted ? { status: "pending_review", reviewedBy: null } : {}),
    ...(data.sources !== undefined
      ? {
          sources: data.sources.map((s, idx) => ({
            id: `${id}-src-${idx + 1}`,
            url: s.url,
            domain: normalizeDomain(s.url),
            title: s.title,
            publisher: s.publisher,
            accessedAt: s.accessedAt,
            quote: s.quote,
          })),
        }
      : {}),
  };

  const updated = await updateAdminQuestion(db, id, patch);
  if (!updated) {
    return jsonError("NOT_FOUND", `Question ${id} not found.`, 404);
  }

  const updatedFields = Object.keys(patch);
  const demotionNote = autoDemoted
    ? "; auto-demoted status approved -> pending_review for editor edit"
    : "";

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: autoDemoted ? "edit_question_demoted" : "edit_question",
    entityType: "question",
    entityId: id,
    diffSummary: `Edited question ${id} (${updatedFields.join(", ")})${demotionNote}`,
  });

  return jsonOk({ id, status: nextStatus, updatedFields });
}
