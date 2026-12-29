import { z } from "zod";
import {
  appendAuditLog,
  listAllAdminCategories,
  setCategoryActive,
  upsertAdminCategory,
} from "@sjl/db";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const upsertCategorySchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .min(2)
    .max(48),
  nameAr: z.string().min(2).max(80),
  descriptionAr: z.string().min(4).max(240),
  coverMediaId: z.string().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

const toggleCategorySchema = z.object({
  id: z.string().min(2).max(48),
  isActive: z.boolean(),
});

export async function GET(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  const items = await listAllAdminCategories(db);
  return jsonOk({ categories: items, total: items.length });
}

export async function POST(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner"]);
  if (!guard.ok) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = upsertCategorySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", "Invalid category payload.", 400, {
      issues: parsed.error.issues,
    });
  }

  const data = parsed.data;
  await upsertAdminCategory(db, {
    id: data.id,
    nameAr: data.nameAr,
    descriptionAr: data.descriptionAr,
    coverMediaId: data.coverMediaId ?? null,
    sortOrder: data.sortOrder,
    isActive: data.isActive,
  });

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: "upsert_category",
    entityType: "category",
    entityId: data.id,
    diffSummary: `Upserted category ${data.id} (active=${String(data.isActive)}, sort=${data.sortOrder})`,
  });

  return jsonOk({ id: data.id, isActive: data.isActive }, 201);
}

export async function PATCH(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner"]);
  if (!guard.ok) return guard.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = toggleCategorySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid category toggle payload.",
      400,
    );
  }

  const updated = await setCategoryActive(
    db,
    parsed.data.id,
    parsed.data.isActive,
  );
  if (!updated) {
    return jsonError("NOT_FOUND", `Category ${parsed.data.id} not found.`, 404);
  }

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: parsed.data.isActive ? "publish_category" : "unpublish_category",
    entityType: "category",
    entityId: parsed.data.id,
    diffSummary: `Set category ${parsed.data.id} isActive=${String(parsed.data.isActive)}`,
  });

  return jsonOk({ id: parsed.data.id, isActive: parsed.data.isActive });
}
