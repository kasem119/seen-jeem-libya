import { listPlayableCategories } from "@sjl/db";
import type { CatalogCategoriesData } from "@sjl/shared";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

export async function GET() {
  try {
    const { db } = await getServerRuntime();
    const categories = await listPlayableCategories(db);
    const data: CatalogCategoriesData = { categories };
    return jsonOk(data);
  } catch {
    return jsonError(
      "CATALOG_LOAD_FAILED",
      "Unable to load trivia categories.",
      500,
    );
  }
}
