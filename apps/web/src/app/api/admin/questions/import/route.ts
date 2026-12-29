import {
  normalizeDomain,
  questionBatchSchema,
  validateQuestionBatch,
} from "@sjl/content-schema";
import {
  appendAuditLog,
  categoryExists,
  insertQuestionWithSources,
} from "@sjl/db";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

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

  const itemsPayload =
    typeof rawBody === "object" &&
    rawBody !== null &&
    "questions" in rawBody &&
    Array.isArray((rawBody as { questions: unknown }).questions)
      ? (rawBody as { questions: unknown[] }).questions
      : rawBody;

  const report = validateQuestionBatch(itemsPayload);
  if (!report.ok) {
    return jsonError(
      "VALIDATION_ERROR",
      "Bulk import batch failed schema or source validation.",
      400,
      { errors: report.errors, warnings: report.warnings },
    );
  }

  const parsed = questionBatchSchema.parse(itemsPayload);
  if (parsed.length === 0) {
    return jsonError("EMPTY_BATCH", "Import batch cannot be empty.", 400);
  }

  const distinctCategoryIds = new Set(parsed.map((q) => q.categoryId));
  for (const catId of distinctCategoryIds) {
    const exists = await categoryExists(db, catId);
    if (!exists) {
      return jsonError(
        "UNKNOWN_CATEGORY",
        `Category ${catId} does not exist.`,
        400,
      );
    }
  }

  // Human publishing gate: all bulk-imported questions ALWAYS land in pending_review.
  let importedCount = 0;
  for (const q of parsed) {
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
      status: "pending_review",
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
    importedCount += 1;
  }

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: "bulk_import_questions",
    entityType: "question",
    entityId: parsed[0]?.categoryId ?? "batch",
    diffSummary: `Imported ${importedCount} questions as pending_review`,
  });

  return jsonOk(
    {
      importedCount,
      status: "pending_review",
      tierCounts: report.tierCounts,
      warnings: report.warnings,
    },
    201,
  );
}
