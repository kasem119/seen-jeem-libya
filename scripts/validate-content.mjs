import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import process from "node:process";
import {
  launchCategoryIdSchema,
  validateQuestionBatch,
} from "../packages/content-schema/src/index.ts";

const contentDir = resolve(process.cwd(), "content", "questions");
const categoriesPath = resolve(process.cwd(), "content", "categories.json");
const categoriesRaw = JSON.parse(readFileSync(categoriesPath, "utf8"));
const knownCategoryIds = new Set(
  Array.isArray(categoriesRaw) ? categoriesRaw.map((c) => c.id) : [],
);

const files = readdirSync(contentDir)
  .filter((name) => name.endsWith(".json"))
  .sort();

if (files.length === 0) {
  console.log("No question files found in content/questions.");
  process.exit(0);
}

let hasErrors = false;
const globalIds = new Set();

for (const file of files) {
  const fullPath = join(contentDir, file);
  const expectedCategoryId = basename(file, ".json");
  const raw = JSON.parse(readFileSync(fullPath, "utf8"));
  const report = validateQuestionBatch(raw);

  if (!launchCategoryIdSchema.safeParse(expectedCategoryId).success) {
    console.error(
      `[FAIL] ${file}: filename slug "${expectedCategoryId}" is not in launchCategoryIdSchema`,
    );
    hasErrors = true;
  }

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item.id === "string") {
        if (globalIds.has(item.id)) {
          console.error(`[FAIL] ${file}: duplicate global ID ${item.id}`);
          hasErrors = true;
        }
        globalIds.add(item.id);
      }
      if (item && typeof item.categoryId === "string") {
        if (!knownCategoryIds.has(item.categoryId)) {
          console.error(
            `[FAIL] ${file}: unknown categoryId "${item.categoryId}" (not in content/categories.json)`,
          );
          hasErrors = true;
        } else if (item.categoryId !== expectedCategoryId) {
          console.error(
            `[FAIL] ${file}: question ${item.id} has categoryId "${item.categoryId}" != "${expectedCategoryId}"`,
          );
          hasErrors = true;
        }
      }
    }
  }

  if (!report.ok) {
    hasErrors = true;
    console.error(`[FAIL] ${file}:`);
    for (const err of report.errors) {
      console.error(`  - ${err}`);
    }
  } else {
    console.log(
      `[OK] ${file}: ${report.total} questions (200:${report.tierCounts[200]}, 400:${report.tierCounts[400]}, 600:${report.tierCounts[600]})`,
    );
    for (const warn of report.warnings) {
      console.warn(`  [WARN] ${warn}`);
    }
  }
}

if (hasErrors) {
  process.exit(1);
}
