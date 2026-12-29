import { z } from "zod";
import {
  getApprovedQuestionsByCategories,
  listPlayableCategories,
} from "@sjl/db";
import {
  GAME_DEFAULTS,
  type MatchPoolCategoryBundle,
  type MatchPoolData,
} from "@sjl/shared";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const matchPoolRequestSchema = z.object({
  categoryIds: z
    .array(z.string().min(1))
    .length(GAME_DEFAULTS.categoriesPerMatch),
  playedQuestionIds: z.array(z.string().min(1)).optional(),
  seed: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = matchPoolRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("VALIDATION_ERROR", "Invalid match pool request.", 400, {
      issues: parsed.error.issues,
    });
  }

  const uniqueCategoryIds = new Set(parsed.data.categoryIds);
  if (uniqueCategoryIds.size !== GAME_DEFAULTS.categoriesPerMatch) {
    return jsonError(
      "DUPLICATE_CATEGORIES",
      "Match pool requires 6 distinct category IDs.",
      400,
    );
  }

  try {
    const { db } = await getServerRuntime(request);
    const allCategories = await listPlayableCategories(db);
    const categoryById = new Map(allCategories.map((c) => [c.id, c]));

    for (const id of parsed.data.categoryIds) {
      const cat = categoryById.get(id);
      if (!cat || !cat.isPlayable) {
        return jsonError(
          "CATEGORY_NOT_PLAYABLE",
          `Category ${id} does not have enough approved questions.`,
          422,
        );
      }
    }

    const approvedQuestions = await getApprovedQuestionsByCategories(
      db,
      parsed.data.categoryIds,
    );

    const bundles: MatchPoolCategoryBundle[] = parsed.data.categoryIds.map(
      (id) => {
        const meta = categoryById.get(id);
        return {
          categoryId: id,
          nameAr: meta?.nameAr ?? id,
          coverMediaUrl: meta?.coverMediaUrl ?? null,
          questions: approvedQuestions.filter((q) => q.categoryId === id),
        };
      },
    );

    const unusedCategoryIds = allCategories
      .filter((c) => !uniqueCategoryIds.has(c.id))
      .map((c) => c.id);

    const reservePool =
      unusedCategoryIds.length > 0
        ? (
            await getApprovedQuestionsByCategories(db, unusedCategoryIds)
          ).filter((q) => q.tier === 400)
        : [];

    const data: MatchPoolData = {
      categories: bundles,
      reserveTieBreakerQuestions: reservePool,
    };
    return jsonOk(data);
  } catch {
    return jsonError("POOL_LOAD_FAILED", "Unable to build match pool.", 500);
  }
}
