import { normalizeDomain, type TriviaQuestionInput } from "@sjl/content-schema";
import type { SjlDatabase } from "./client";
import {
  ensureLaunchPackAndCategories,
  insertQuestionWithSources,
} from "./repositories";

export interface SeedCategoryInput {
  readonly id: string;
  readonly nameAr: string;
  readonly descriptionAr: string;
  readonly sortOrder: number;
}

export async function seedCatalogToDb(
  db: SjlDatabase,
  categoriesList: readonly SeedCategoryInput[],
  questionsList: readonly TriviaQuestionInput[],
): Promise<{
  readonly categoriesSeeded: number;
  readonly questionsSeeded: number;
}> {
  await ensureLaunchPackAndCategories(db, categoriesList);

  let questionsSeeded = 0;
  for (const q of questionsList) {
    await insertQuestionWithSources(db, {
      id: q.id,
      categoryId: q.categoryId,
      tier: q.tier,
      type: q.type,
      promptText: q.prompt.text,
      answerText: q.answer.text,
      acceptableAnswers: q.answer.acceptable ?? [],
      explanation: q.answer.explanation ?? null,
      language: q.language === "ly-dialect" ? "ar-LY" : "ar-MSA",
      difficultyRationale: q.difficultyRationale,
      tags: q.tags ?? [],
      timeSensitive: q.timeSensitive,
      asOf: q.asOf ?? null,
      status: q.status === "rejected" ? "draft" : q.status,
      createdBy: q.createdBy,
      createdAt: q.createdAt,
      sources: q.sources.map((src, index) => ({
        id: `${q.id}-src-${index + 1}`,
        url: src.url,
        domain: normalizeDomain(src.url),
        title: src.title,
        publisher: src.publisher,
        accessedAt: src.accessedAt,
        quote: src.quote,
      })),
    });
    questionsSeeded += 1;
  }

  return {
    categoriesSeeded: categoriesList.length,
    questionsSeeded,
  };
}
