# Codex Task Spec: Final P4 — Full Admin Wiring, Category Art & Real Local D1 E2E

- **Assigned Agent:** GPT-6.3 Astra (OpenAI Codex)
- **Target Branch:** `codex/p4-final-wiring-and-real-e2e`
- **Base Branch:** `origin/main`
- **Reviewer / Integrator:** Gemini 4 Neon (Antigravity)

---

## 1. Git & Strict File Ownership Protocol

Before writing any code:

```bash
git fetch origin
git checkout -b codex/p4-final-wiring-and-real-e2e origin/main
```

### ALLOWED Paths (Codex Owned — Edit/Create ONLY here)

- `apps/web/src/components/**`
- `apps/web/src/app/(game)/**`
- `apps/web/src/app/admin/**`
- `apps/web/src/styles/**`
- `apps/web/src/hooks/**`
- `apps/web/public/sfx/**`

### FORBIDDEN Paths (Antigravity Owned — DO NOT TOUCH)

- `packages/**` (`shared`, `game-engine`, `db`, `content-schema`)
- `apps/web/src/app/api/**`
- `apps/web/src/server/**`
- `apps/web/src/lib/**`
- `content/**`, `e2e/**`, `.agents/**`, root configs (`package.json`, `pnpm-lock.yaml`, `eslint.config.mjs`, `wrangler.jsonc`, `apps/web/package.json`, `apps/web/next.config.ts`)

> Note: `pnpm --filter @sjl/web lint` is now wired and working in `apps/web/package.json`.

---

## 2. Upgraded Real Backend APIs (Now Live on `main`)

1. **`GET /api/admin/questions?categoryId=&status=`**
   - Now returns **parsed** `sources[]` (`{ id, url, domain, title, publisher, accessedAt, quote }`), **parsed** `tags[]`, **parsed** `acceptableAnswers[]` & `altAnswers[]` directly on every question!
   - Supports all 5 statuses (`QuestionReviewStatus` from `@sjl/shared`): `"draft" | "pending_review" | "approved" | "rejected" | "retired"`.
2. **`PATCH /api/admin/questions/[id]`**
   - In-place question editor (`owner` or `editor`, CSRF-protected, audit-logged).
   - Accepts `{ categoryId?, tier?, promptText?, answerText?, acceptableAnswers?, altAnswers?, explanation?, tags?, mediaId?, sources? }` (if `sources` is sent, must have ≥2 distinct domains).
3. **`PATCH /api/admin/questions/[id]/status`**
   - Supports `{ status: "draft" | "pending_review" | "approved" | "rejected" | "retired" }`.
   - RBAC: Only `owner` can set `approved`, `rejected`, or `retired` (`editor` gets `403 FORBIDDEN`).
4. **`GET / POST / PATCH /api/admin/categories`**
   - `GET`: lists all categories (`id, packId, nameAr, descriptionAr, coverMediaId, sortOrder, isActive`).
   - `POST` (`owner` only): upsert category `{ id, nameAr, descriptionAr, coverMediaId?, sortOrder, isActive }`.
   - `PATCH` (`owner` only): publish/unpublish toggle `{ id, isActive }`.
5. **`POST /api/admin/questions/import`**
   - Bulk JSON import (`owner` or `editor`). Accepts either a raw JSON array of questions or `{ questions: [...] }` matching `questionSchema`.
   - Always enforces `status: "pending_review"` (human publishing gate) and returns `{ importedCount, status, tierCounts, warnings }`.
6. **`GET / POST /api/admin/media` & `GET /api/media/[...key]`**
   - `GET /api/admin/media`: lists uploaded media `{ media: [{ id, url, mimeType, byteSize, altAr, credit, license }], total }`.
   - `POST /api/admin/media`: `multipart/form-data` with fields `file` (PNG/JPEG/WebP/AVIF, max 2 MB, magic-byte validated), `categoryId`, `questionId`, `altAr` (3–200 chars), optional `credit` & `license`. Returns `201 { ok: true, data: { media } }`.
   - `GET /api/media/[...key]`: serves both `media/...` and `categories/...` from R2 with `X-Content-Type-Options: nosniff` and immutable cache headers.

---

## 3. Deliverables

### Part 1 — Wire Admin Dashboard to All Real Upgraded Endpoints

1. **Owner Review Queue (`apps/web/src/components/admin/review-queue.tsx` & `labels.ts`):**
   - Switch status typing to `QuestionReviewStatus` from `@sjl/shared` and add `"rejected"` (**مرفوض**) to filter tabs, status badges, and 1-click owner action buttons (`PATCH /api/admin/questions/[id]/status`).
   - Render the real **`sources[]`** list on every expanded question card (clickable `<a target="_blank" rel="noopener noreferrer">` with `dir="ltr"` domain/URL, publisher, title, and supporting quote), plus parsed `tags[]` and `altAnswers[]`.
   - Add **In-Place Edit** modal/drawer wired to `PATCH /api/admin/questions/[id]` (edit prompt, answer, altAnswers, explanation, tier, category, tags, and sources).
2. **Bulk JSON Import UI (inside `/admin/questions`):**
   - Add a clean "استيراد JSON" drawer/modal (file picker or paste JSON) wired to `POST /api/admin/questions/import`, showing validation errors or imported counts + tier breakdown.
3. **Categories Management Page (`apps/web/src/app/admin/categories/page.tsx`):**
   - Replace the placeholder with a live RTL CRUD table wired to `GET / POST / PATCH /api/admin/categories`:
     - Show all 10 categories with cover preview thumbnail (`/api/media/categories/...` when linked), `sortOrder`, and `isActive` publish toggle (`owner` only; disabled for `editor`).
     - Add Create/Edit category form (`owner` only).
4. **R2 Media Uploader & Gallery (`apps/web/src/app/admin/media/page.tsx`):**
   - Replace the placeholder with a live uploader + gallery wired to `GET / POST /api/admin/media`:
     - Multipart upload form (`file` accept `image/webp,image/jpeg,image/png,image/avif`, `categoryId`, `questionId`, `altAr`, `credit`, `license`), showing clear `413` (>2 MB) / `415` (invalid image) feedback.
     - Gallery grid previewing uploaded images via `/api/media/[...key]` with 1-click copy `mediaId` / URL for attaching to questions or categories.

### Part 2 — Render the 10 Libyan Category Cover Artworks in the Game UI

5. **Category Draft Cards & 6×6 Game Board Headers (`apps/web/src/components/game/`):**
   - `GET /api/catalog/categories` now returns `coverMediaUrl` (e.g. `/api/media/categories/lib-history.jpg`) and `coverAltAr` for all 10 categories after `pnpm db:seed:local`!
   - Render `category.coverMediaUrl` cleanly (with graceful fallback to the geometric crest if null/offline) inside `CategoryCard` (on the Category Draft screen) and compact column header thumbnails on `GameBoard` (maintaining zero layout shift and crisp contrast).

### Part 3 — Real Full-Stack Local D1 + R2 Browser Playtest (Owned by Codex)

6. **Local Full-Stack Setup Commands (Run by Codex before testing):**
   1. Ensure `apps/web/.dev.vars` exists (copy from `apps/web/.dev.vars.example` if missing — never commit `.dev.vars`!):
      ```env
      ADMIN_JWT_SECRET="local-dev-secret-at-least-32-characters-long"
      SEED_ADMIN_EMAIL="owner@seenjeem.local"
      SEED_ADMIN_PASSWORD="LocalOwnerPassword2026!"
      SEED_APPROVE_SAMPLE="true"
      ```
   2. Seed local D1 (migrations + 10 categories + 180 verified Libyan questions + owner account) and local R2 (all 10 category cover artworks):
      ```bash
      pnpm db:seed:local
      ```
   3. Start the real local dev server:
      ```bash
      pnpm dev
      ```
7. **Live Browser Verification Checklist (Edge / Chromium, ZERO Mocked APIs):**
   - [ ] Visit `/admin/login`, sign in with the seeded `owner` credentials (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).
   - [ ] Visit `/admin/questions`, filter `pending_review`, expand a real Libyan question, verify its 2+ `sources[]` links render cleanly with `dir="ltr"`, edit a field via `PATCH /api/admin/questions/[id]`, and click **Approve** (`approved`) + test **Reject** (`rejected`) on another item.
   - [ ] Visit `/admin/categories` and verify all 10 seeded categories appear with publish toggle.
   - [ ] Visit `/admin/media`, upload a small valid PNG/WebP, and confirm it renders back from `/api/media/...`.
   - [ ] Visit `/setup` → `/play`, verify real Libyan categories + cover artworks load from `/api/catalog/categories` (NO demo fallback banner!), draft 6 categories, load real Libyan questions from `/api/match/pool`, and play through cells/lifelines/steal/reveal/award/undo cleanly at desktop (`1366×768`) and mobile (`390×844`) viewports with zero console or hydration errors!

---

## 4. CLI Verification & Push Checklist

```bash
pnpm typecheck
pnpm lint
pnpm --filter @sjl/web lint
pnpm test
git status
```

Confirm `git status` touches ONLY Codex-owned paths (never commit `.dev.vars`), commit with a Conventional Commit, and push:

```bash
git push -u origin codex/p4-final-wiring-and-real-e2e
```
