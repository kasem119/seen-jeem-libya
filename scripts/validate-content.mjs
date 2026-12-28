import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { validateQuestionBatch } from "../packages/content-schema/src/index.ts";

const contentDir = resolve(process.cwd(), "content", "questions");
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
  const raw = JSON.parse(readFileSync(fullPath, "utf8"));
  const report = validateQuestionBatch(raw);

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item.id === "string") {
        if (globalIds.has(item.id)) {
          console.error(`[FAIL] ${file}: duplicate global ID ${item.id}`);
          hasErrors = true;
        }
        globalIds.add(item.id);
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
