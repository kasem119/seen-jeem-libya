import console from "node:console";
import { webcrypto } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { join, relative, resolve } from "node:path";
import process from "node:process";
import { TextEncoder } from "node:util";
import {
  normalizeDomain,
  validateQuestionBatch,
} from "../packages/content-schema/src/index.ts";

const ROOT = process.cwd();
const WEB_DIR = resolve(ROOT, "apps", "web");
const DEV_VARS_PATH = resolve(WEB_DIR, ".dev.vars");

function parseCliArgs(argv) {
  let production = false;
  let emitSqlPath = null;
  let noApproveSample = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--production") {
      production = true;
      noApproveSample = true;
    } else if (arg === "--no-approve-sample") {
      noApproveSample = true;
    } else if (arg === "--emit-sql") {
      const next = argv[i + 1];
      if (!next) {
        throw new Error("--emit-sql requires a target file path.");
      }
      emitSqlPath = resolve(ROOT, next);
      i += 1;
    } else if (arg && arg.startsWith("--emit-sql=")) {
      emitSqlPath = resolve(ROOT, arg.slice("--emit-sql=".length));
    }
  }

  return { production, emitSqlPath, noApproveSample };
}

function loadDevVars(filePath) {
  const vars = {};
  if (!existsSync(filePath)) return vars;
  const lines = readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed
      .slice(eqIdx + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    vars[key] = value;
  }
  return vars;
}

function sqlStr(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

export function mimeForFile(filename) {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".avif")) return "image/avif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

async function hashPasswordPbkdf2(password) {
  const iterations = 100_000;
  const salt = new Uint8Array(16);
  webcrypto.getRandomValues(salt);
  const encoder = new TextEncoder();
  const baseKey = await webcrypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await webcrypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    baseKey,
    256,
  );
  const toHex = (buf) =>
    Array.from(new Uint8Array(buf), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  return `pbkdf2_sha256$${iterations}$${toHex(salt)}$${toHex(derived)}`;
}

/**
 * Resolves the local Wrangler JS CLI entrypoint so we invoke `process.execPath`
 * directly with `shell: false`. This avoids Windows cmd.exe splitting paths that
 * contain spaces (e.g. `seen jeem Libya`) and eliminates Node DEP0190 warnings.
 */
export function resolveWranglerCli(rootDir = ROOT) {
  const candidates = [
    resolve(
      rootDir,
      "apps",
      "web",
      "node_modules",
      "wrangler",
      "bin",
      "wrangler.js",
    ),
    resolve(rootDir, "node_modules", "wrangler", "bin", "wrangler.js"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `Unable to locate wrangler/bin/wrangler.js under ${rootDir}. Run pnpm install first.`,
  );
}

function runWrangler(wranglerArgs) {
  const wranglerCli = resolveWranglerCli(ROOT);
  const result = spawnSync(process.execPath, [wranglerCli, ...wranglerArgs], {
    cwd: WEB_DIR,
    stdio: "inherit",
    shell: false,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

export async function buildSeedPlan(options = {}) {
  const production = Boolean(options.production);
  const devVars = production ? {} : loadDevVars(DEV_VARS_PATH);

  const adminEmail = (
    process.env["SEED_ADMIN_EMAIL"] ??
    devVars["SEED_ADMIN_EMAIL"] ??
    ""
  )
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env["SEED_ADMIN_PASSWORD"] ?? devVars["SEED_ADMIN_PASSWORD"] ?? "";

  const approveSample =
    production || options.noApproveSample
      ? false
      : (process.env["SEED_APPROVE_SAMPLE"] ??
          devVars["SEED_APPROVE_SAMPLE"] ??
          "true") !== "false";

  const categoriesPath = resolve(ROOT, "content", "categories.json");
  const categories = JSON.parse(readFileSync(categoriesPath, "utf8"));

  const mediaManifestPath = resolve(
    ROOT,
    "content",
    "media",
    "categories",
    "manifest.json",
  );
  const mediaManifest = existsSync(mediaManifestPath)
    ? JSON.parse(readFileSync(mediaManifestPath, "utf8"))
    : { categories: [] };
  const coverByCategory = new Map(
    (mediaManifest.categories ?? []).map((entry) => [entry.categoryId, entry]),
  );

  const nowIso = new Date().toISOString();
  const statements = [
    "PRAGMA foreign_keys = ON;",
    `INSERT INTO packs (id, name_ar, is_free, price_minor, currency, status) VALUES ('pack-launch-free', 'الباقة الليبية الأساسية', 1, 0, 'LYD', 'active') ON CONFLICT(id) DO UPDATE SET name_ar = excluded.name_ar, status = excluded.status;`,
  ];

  const r2Uploads = [];

  for (const cat of categories) {
    const coverEntry = coverByCategory.get(cat.id);
    let coverMediaId = null;

    if (coverEntry) {
      const localCoverPath = resolve(
        ROOT,
        "content",
        "media",
        "categories",
        coverEntry.file,
      );
      if (existsSync(localCoverPath)) {
        coverMediaId = `media-cat-${cat.id}`;
        const r2Key = `categories/${coverEntry.file}`;
        const mimeType = mimeForFile(coverEntry.file);
        const byteSize = statSync(localCoverPath).size;
        statements.push(
          `INSERT INTO media (id, r2_key, mime_type, byte_size, alt_ar, credit, license, created_at) VALUES (${sqlStr(coverMediaId)}, ${sqlStr(r2Key)}, ${sqlStr(mimeType)}, ${byteSize}, ${sqlStr(coverEntry.altAr)}, 'Seen Jeem Libya', 'Project Original', ${sqlStr(nowIso)}) ON CONFLICT(id) DO UPDATE SET r2_key = excluded.r2_key, mime_type = excluded.mime_type, byte_size = excluded.byte_size, alt_ar = excluded.alt_ar, credit = excluded.credit, license = excluded.license;`,
        );
        r2Uploads.push({ r2Key, localCoverPath, mimeType });
      }
    }

    statements.push(
      `INSERT INTO categories (id, pack_id, name_ar, description_ar, cover_media_id, sort_order, is_active) VALUES (${sqlStr(cat.id)}, 'pack-launch-free', ${sqlStr(cat.nameAr)}, ${sqlStr(cat.descriptionAr)}, ${sqlStr(coverMediaId)}, ${Number(cat.sortOrder) || 0}, 1) ON CONFLICT(id) DO UPDATE SET name_ar = excluded.name_ar, description_ar = excluded.description_ar, cover_media_id = COALESCE(categories.cover_media_id, excluded.cover_media_id), sort_order = excluded.sort_order;`,
    );
  }

  let ownerSeeded = false;
  if (adminEmail && adminPassword.length >= 8) {
    const hash = await hashPasswordPbkdf2(adminPassword);
    const adminId = production ? "admin-owner-initial" : "admin-owner-local";
    statements.push(
      `INSERT INTO admin_users (id, email, password_hash, role, created_at) VALUES (${sqlStr(adminId)}, ${sqlStr(adminEmail)}, ${sqlStr(hash)}, 'owner', ${sqlStr(nowIso)}) ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = 'owner';`,
    );
    ownerSeeded = true;
  }

  const questionsDir = resolve(ROOT, "content", "questions");
  const files = existsSync(questionsDir)
    ? readdirSync(questionsDir)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [];

  let totalQuestions = 0;
  let approvedSampleCount = 0;

  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(questionsDir, file), "utf8"));
    const report = validateQuestionBatch(raw);
    if (!report.ok) {
      throw new Error(
        `[seed] Validation failed for ${file}: ${report.errors.join("; ")}`,
      );
    }

    const approvedPerTier = { 200: 0, 400: 0, 600: 0 };

    for (const q of raw) {
      let status = "pending_review";
      if (approveSample && approvedPerTier[q.tier] < 2) {
        status = "approved";
        approvedPerTier[q.tier] += 1;
        approvedSampleCount += 1;
      }

      const lang = q.language === "ly-dialect" ? "ar-LY" : "ar-MSA";

      // Upsert question fields on re-seed so repaired prompts/answers/explanations
      // update cleanly while preserving any existing owner review status/reviewed_by!
      const statusUpdateExpr = approveSample
        ? `CASE WHEN questions.status = 'pending_review' AND excluded.status = 'approved' THEN 'approved' ELSE questions.status END`
        : `questions.status`;

      statements.push(
        `INSERT INTO questions (id, category_id, tier, type, prompt_text, answer_text, acceptable_json, explanation, language, difficulty_rationale, tags_json, time_sensitive, as_of, status, created_by, created_at) VALUES (${sqlStr(q.id)}, ${sqlStr(q.categoryId)}, ${q.tier}, ${sqlStr(q.type)}, ${sqlStr(q.prompt.text)}, ${sqlStr(q.answer.text)}, ${sqlStr(JSON.stringify(q.answer.acceptable ?? []))}, ${sqlStr(q.answer.explanation ?? null)}, ${sqlStr(lang)}, ${sqlStr(q.difficultyRationale)}, ${sqlStr(JSON.stringify(q.tags ?? []))}, ${q.timeSensitive ? 1 : 0}, ${sqlStr(q.asOf ?? null)}, ${sqlStr(status)}, ${sqlStr(q.createdBy)}, ${sqlStr(q.createdAt)}) ON CONFLICT(id) DO UPDATE SET category_id = excluded.category_id, tier = excluded.tier, type = excluded.type, prompt_text = excluded.prompt_text, answer_text = excluded.answer_text, acceptable_json = excluded.acceptable_json, explanation = excluded.explanation, language = excluded.language, difficulty_rationale = excluded.difficulty_rationale, tags_json = excluded.tags_json, time_sensitive = excluded.time_sensitive, as_of = excluded.as_of, status = ${statusUpdateExpr};`,
      );

      // Replace question_sources cleanly so repaired source URLs/titles/quotes sync on re-seed.
      statements.push(
        `DELETE FROM question_sources WHERE question_id = ${sqlStr(q.id)};`,
      );
      q.sources.forEach((src, idx) => {
        const srcId = `${q.id}-src-${idx + 1}`;
        statements.push(
          `INSERT INTO question_sources (id, question_id, url, domain, title, publisher, accessed_at, quote) VALUES (${sqlStr(srcId)}, ${sqlStr(q.id)}, ${sqlStr(src.url)}, ${sqlStr(normalizeDomain(src.url))}, ${sqlStr(src.title)}, ${sqlStr(src.publisher ?? null)}, ${sqlStr(src.accessedAt)}, ${sqlStr(src.quote ?? null)});`,
        );
      });

      totalQuestions += 1;
    }
  }

  return {
    statements,
    r2Uploads,
    categoriesCount: categories.length,
    totalQuestions,
    approvedSampleCount,
    ownerSeeded,
    adminEmail,
  };
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const plan = await buildSeedPlan(cli);

  if (plan.ownerSeeded) {
    console.log(`[seed] Prepared owner account for ${plan.adminEmail}`);
  } else {
    console.warn(
      "[seed] Skipping owner user seed (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD >= 8 chars to seed an owner).",
    );
  }

  if (cli.emitSqlPath) {
    mkdirSync(resolve(cli.emitSqlPath, ".."), { recursive: true });
    writeFileSync(cli.emitSqlPath, `${plan.statements.join("\n")}\n`, "utf8");
    console.log(
      `[seed] Wrote SQL file (${plan.categoriesCount} categories, ${plan.totalQuestions} questions, ${plan.approvedSampleCount} auto-approved) to ${cli.emitSqlPath}`,
    );
    return;
  }

  const tmpDir = resolve(WEB_DIR, ".wrangler");
  mkdirSync(tmpDir, { recursive: true });
  const sqlFile = join(tmpDir, "tmp-seed-local.sql");
  const relativeSqlFile = relative(WEB_DIR, sqlFile);
  writeFileSync(sqlFile, `${plan.statements.join("\n")}\n`, "utf8");

  try {
    console.log("[seed] Applying local D1 migrations...");
    runWrangler(["d1", "migrations", "apply", "DB", "--local"]);

    console.log(
      `[seed] Executing seed SQL (${plan.categoriesCount} categories, ${plan.totalQuestions} questions, ${plan.approvedSampleCount} local sample approved)...`,
    );
    runWrangler(["d1", "execute", "DB", "--local", "--file", relativeSqlFile]);

    if (plan.r2Uploads.length > 0) {
      console.log(
        `[seed] Seeding ${plan.r2Uploads.length} category cover artworks into local R2 (/api/media/categories/<file>)...`,
      );
      for (const item of plan.r2Uploads) {
        const relativeCoverPath = relative(WEB_DIR, item.localCoverPath);
        runWrangler([
          "r2",
          "object",
          "put",
          `seen-jeem-libya-media/${item.r2Key}`,
          "--file",
          relativeCoverPath,
          "--content-type",
          item.mimeType,
          "--local",
        ]);
      }
    }

    console.log("[seed] Local D1 + R2 seed completed successfully.");
  } finally {
    if (existsSync(sqlFile)) {
      unlinkSync(sqlFile);
    }
  }
}

const isMainModule =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(ROOT, "scripts", "seed-local.mjs");

if (isMainModule) {
  await main();
}
