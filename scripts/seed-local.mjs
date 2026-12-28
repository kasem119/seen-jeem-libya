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
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import process from "node:process";
import { TextEncoder } from "node:util";
import {
  normalizeDomain,
  validateQuestionBatch,
} from "../packages/content-schema/src/index.ts";

const ROOT = process.cwd();
const DEV_VARS_PATH = resolve(ROOT, "apps", "web", ".dev.vars");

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
    const value = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    vars[key] = value;
  }
  return vars;
}

function sqlStr(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function mimeForFile(filename) {
  if (filename.endsWith(".jpg") || filename.endsWith(".jpeg")) return "image/jpeg";
  if (filename.endsWith(".png")) return "image/png";
  if (filename.endsWith(".webp")) return "image/webp";
  if (filename.endsWith(".svg")) return "image/svg+xml";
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
    Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(
      "",
    );
  return `pbkdf2_sha256$${iterations}$${toHex(salt)}$${toHex(derived)}`;
}

async function main() {
  const devVars = loadDevVars(DEV_VARS_PATH);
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
    (process.env["SEED_APPROVE_SAMPLE"] ??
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
    `INSERT OR IGNORE INTO packs (id, name_ar, is_free, price_minor, currency, status) VALUES ('pack-launch-free', 'الباقة الليبية الأساسية', 1, 0, 'LYD', 'active');`,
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
          `INSERT OR IGNORE INTO media (id, r2_key, mime_type, byte_size, alt_ar, credit, license, created_at) VALUES (${sqlStr(coverMediaId)}, ${sqlStr(r2Key)}, ${sqlStr(mimeType)}, ${byteSize}, ${sqlStr(coverEntry.altAr)}, 'Seen Jeem Libya', 'Project Original', ${sqlStr(nowIso)});`,
        );
        r2Uploads.push({ r2Key, localCoverPath, mimeType });
      }
    }

    statements.push(
      `INSERT OR IGNORE INTO categories (id, pack_id, name_ar, description_ar, cover_media_id, sort_order, is_active) VALUES (${sqlStr(cat.id)}, 'pack-launch-free', ${sqlStr(cat.nameAr)}, ${sqlStr(cat.descriptionAr)}, ${sqlStr(coverMediaId)}, ${Number(cat.sortOrder) || 0}, 1);`,
    );
    if (coverMediaId) {
      statements.push(
        `UPDATE categories SET cover_media_id = ${sqlStr(coverMediaId)} WHERE id = ${sqlStr(cat.id)} AND cover_media_id IS NULL;`,
      );
    }
  }

  if (adminEmail && adminPassword.length >= 8) {
    const hash = await hashPasswordPbkdf2(adminPassword);
    statements.push(
      `INSERT OR IGNORE INTO admin_users (id, email, password_hash, role, created_at) VALUES ('admin-owner-local', ${sqlStr(adminEmail)}, ${sqlStr(hash)}, 'owner', ${sqlStr(nowIso)});`,
    );
    console.log(`[seed] Prepared local owner account for ${adminEmail}`);
  } else {
    console.warn(
      "[seed] Skipping owner user seed (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in apps/web/.dev.vars to seed a local owner).",
    );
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
      console.error(`[seed] Validation failed for ${file}:`, report.errors);
      process.exit(1);
    }

    const approvedPerTier = { 200: 0, 400: 0, 600: 0 };

    for (const q of raw) {
      let status = q.status;
      if (approveSample && approvedPerTier[q.tier] < 2) {
        status = "approved";
        approvedPerTier[q.tier] += 1;
        approvedSampleCount += 1;
      }

      const lang = q.language === "ly-dialect" ? "ar-LY" : "ar-MSA";
      statements.push(
        `INSERT OR IGNORE INTO questions (id, category_id, tier, type, prompt_text, answer_text, acceptable_json, explanation, language, difficulty_rationale, tags_json, time_sensitive, as_of, status, created_by, created_at) VALUES (${sqlStr(q.id)}, ${sqlStr(q.categoryId)}, ${q.tier}, ${sqlStr(q.type)}, ${sqlStr(q.prompt.text)}, ${sqlStr(q.answer.text)}, ${sqlStr(JSON.stringify(q.answer.acceptable ?? []))}, ${sqlStr(q.answer.explanation ?? null)}, ${sqlStr(lang)}, ${sqlStr(q.difficultyRationale)}, ${sqlStr(JSON.stringify(q.tags ?? []))}, ${q.timeSensitive ? 1 : 0}, ${sqlStr(q.asOf ?? null)}, ${sqlStr(status)}, ${sqlStr(q.createdBy)}, ${sqlStr(q.createdAt)});`,
      );

      q.sources.forEach((src, idx) => {
        const srcId = `${q.id}-src-${idx + 1}`;
        statements.push(
          `INSERT OR IGNORE INTO question_sources (id, question_id, url, domain, title, publisher, accessed_at, quote) VALUES (${sqlStr(srcId)}, ${sqlStr(q.id)}, ${sqlStr(src.url)}, ${sqlStr(normalizeDomain(src.url))}, ${sqlStr(src.title)}, ${sqlStr(src.publisher ?? null)}, ${sqlStr(src.accessedAt)}, ${sqlStr(src.quote ?? null)});`,
        );
      });

      totalQuestions += 1;
    }
  }

  const tmpDir = resolve(ROOT, "apps", "web", ".wrangler");
  mkdirSync(tmpDir, { recursive: true });
  const sqlFile = join(tmpDir, "tmp-seed-local.sql");
  writeFileSync(sqlFile, statements.join("\n"), "utf8");

  const pnpmCmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  try {
    console.log("[seed] Applying local D1 migrations...");
    execFileSync(pnpmCmd, ["--filter", "@sjl/web", "db:migrate:local"], {
      cwd: ROOT,
      stdio: "inherit",
    });

    console.log(
      `[seed] Executing seed SQL (${categories.length} categories, ${totalQuestions} questions, ${approvedSampleCount} local sample approved)...`,
    );
    execFileSync(
      pnpmCmd,
      [
        "--filter",
        "@sjl/web",
        "exec",
        "wrangler",
        "d1",
        "execute",
        "DB",
        "--local",
        "--file",
        sqlFile,
      ],
      { cwd: ROOT, stdio: "inherit" },
    );

    if (r2Uploads.length > 0) {
      console.log(
        `[seed] Seeding ${r2Uploads.length} category cover artworks into local R2 (/api/media/categories/<file>)...`,
      );
      for (const item of r2Uploads) {
        execFileSync(
          pnpmCmd,
          [
            "--filter",
            "@sjl/web",
            "exec",
            "wrangler",
            "r2",
            "object",
            "put",
            `seen-jeem-libya-media/${item.r2Key}`,
            "--file",
            item.localCoverPath,
            "--content-type",
            item.mimeType,
            "--local",
          ],
          { cwd: ROOT, stdio: "inherit" },
        );
      }
    }

    console.log("[seed] Local D1 + R2 seed completed successfully.");
  } finally {
    if (existsSync(sqlFile)) {
      unlinkSync(sqlFile);
    }
  }
}

await main();
