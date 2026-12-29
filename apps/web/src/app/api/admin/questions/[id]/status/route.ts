import { z } from "zod";
import { appendAuditLog, updateQuestionStatus } from "@sjl/db";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const updateStatusSchema = z.object({
  status: z.enum([
    "draft",
    "pending_review",
    "approved",
    "rejected",
    "retired",
  ]),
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

  const parsed = updateStatusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", "Invalid status value.", 400);
  }

  // Human publishing gate: only `owner` may approve, reject, or retire questions.
  if (
    (parsed.data.status === "approved" ||
      parsed.data.status === "rejected" ||
      parsed.data.status === "retired") &&
    guard.session.role !== "owner"
  ) {
    return jsonError(
      "FORBIDDEN",
      "Only an authenticated owner can approve, reject, or retire questions.",
      403,
    );
  }

  const { id } = await context.params;
  const updated = await updateQuestionStatus(db, {
    questionId: id,
    status: parsed.data.status,
    reviewedBy: guard.session.sub,
  });

  if (!updated) {
    return jsonError("NOT_FOUND", `Question ${id} not found.`, 404);
  }

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: `status_${parsed.data.status}`,
    entityType: "question",
    entityId: id,
    diffSummary: `Transitioned question ${id} to ${parsed.data.status}`,
  });

  return jsonOk({ id, status: parsed.data.status });
}
