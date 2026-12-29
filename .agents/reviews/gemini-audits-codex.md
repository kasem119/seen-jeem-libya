# Full Pre-Launch Cross-Audit Report — Seen Jeem Libya (`v1.0.1`)

- **Audited Commit / Tag:** `origin/main` @ `83301b8` (`tag: v1.0.1`, merged `codex/p5-ux-clarity-and-rules`)
- **Audit Branch:** `gemini/prelaunch-audit`
- **Auditor:** Gemini 4 (Principal Security, Architecture, RTL & QA Auditor — CLI/Static Code Audit)
- **Date:** 2026-12-29
- **Scope:**
  1. All Codex-owned frontend & admin files (`apps/web/src/components/**`, `apps/web/src/app/(game)/**`, `apps/web/src/app/admin/**`, `apps/web/src/styles/**`, `apps/web/src/hooks/**`, `apps/web/public/sfx/**`).
  2. Full-project production sweep across `packages/game-engine`, `packages/shared`, `packages/db`, `packages/content-schema`, `apps/web/src/app/api/**`, `apps/web/src/server/**`, `content/**`, `e2e/**`, `scripts/**`, `apps/web/next.config.ts`, `apps/web/src/app/manifest.ts`, `apps/web/wrangler.jsonc`, `.github/workflows/ci.yml`, and `.gitignore`.

---

## Executive Verdict

**Release Readiness:** **CONDITIONAL HOLD — Fix 2 Critical and 6 High findings before production `pnpm deploy`.**

Codex's `v1.0.1` UI implementation is remarkably compact, well-structured, free of `dangerouslySetInnerHTML`/XSS sinks, strictly free of banned physical Tailwind/CSS directional utilities, and faithfully wires the new **`قوانين اللعبة`** modal (including automatic countdown timer suspension while reading rules), Pre-Reveal turn/`دبّلها` window, and Reveal owner-vs-steal `AwardSheet` to `@sjl/game-engine`. All core build, lint, typecheck, unit test (78/78 passing, 98.35% engine branch coverage), and trivia content validation (180/180 questions) gates pass.

However, the full cross-stack audit uncovered **2 Critical security issues**, **6 High launch/RBAC/CI/E2E blockers**, **8 Medium correctness/hardening issues**, and **6 Low polish items** that should be resolved in a targeted pre-launch stabilization pass.

| Severity     | Count | Summary                                                                                                                                                                                                                                                                                                                                                                             |
| :----------- | :---: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Critical** | **2** | Hardcoded JWT secret fallback in `getServerRuntime()`; unsandboxed SVG serving on same-origin `/api/media/[...key]` under `'unsafe-inline'` CSP                                                                                                                                                                                                                                     |
| **High**     | **6** | Root `/` still renders P0 "Coming Soon" page with no link/redirect to `/setup`; `editor` role can modify live `approved` questions in-place; CI `pnpm format:check` fails on 37 files; no server/edge middleware guarding `/admin/*`; custom categories unusable in admin dropdowns & question Zod schema; Playwright E2E covers only `/` status card                               |
| **Medium**   | **8** | `AwardSheet` & engine allow steal awards when `stealEnabled === false`; `/admin/categories` covers break/wipe after >100 media rows; `manifest.ts` missing PWA `icons`; silent duplicate-ID ignore on question create; unguarded `localStorage` calls; incomplete CSP/HSTS directives; in-memory login rate limiter & `wrangler.jsonc` traces/D1 ID; unindexed/unbounded D1 queries |
| **Low**      | **6** | Split i18n dictionaries & minor `<bdi>`/spacing gaps; `1920×1080` TV vertical budget tightness; missing `onError` on question media & hidden `mediaId` on question create; `UNDO` after early `END_MATCH`; missing Admin Audit Log UI tab; dead `.symbol` CSS & Next.js dev file noise                                                                                              |

---

## 1. Production CLI Sweep Results

All checks executed on clean `origin/main` (`83301b8` / `v1.0.1`):

| Check / Command                                             |   Exit Code    | Evidence & Notes                                                                                                                                                           |
| :---------------------------------------------------------- | :------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git merge-base --is-ancestor v1.0.1 origin/main`           |   `0` (PASS)   | `origin/main` is at `83301b8` (`tag: v1.0.1`, `codex/p5-ux-clarity-and-rules`).                                                                                            |
| `pnpm typecheck`                                            |   `0` (PASS)   | All 5 workspaces (`shared`, `content-schema`, `game-engine`, `db`, `web`) pass strict `tsc --noEmit` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). |
| `pnpm lint`                                                 |   `0` (PASS)   | Root ESLint (`typescript-eslint` strict + physical RTL ban + engine purity rules) passes with 0 errors.                                                                    |
| `pnpm --filter @sjl/web lint`                               |   `0` (PASS)   | Passes (emits benign Next.js App Router note: `Pages directory cannot be found`).                                                                                          |
| `pnpm test`                                                 |   `0` (PASS)   | **12/12 test suites, 78/78 tests passing** (`3.10s`).                                                                                                                      |
| `pnpm --filter @sjl/game-engine exec vitest run --coverage` |   `0` (PASS)   | **98.35% branch coverage**, **99.06% statement coverage**, **100% function coverage** (exceeds ≥95% target).                                                               |
| `pnpm content:validate`                                     |   `0` (PASS)   | All **10 categories × 18 questions = 180 questions** (`200:6, 400:6, 600:6` each) pass schema, unique ID, ≥2 distinct source domains, and max-1-Wikipedia rules.           |
| `pnpm --filter @sjl/web build`                              |   `0` (PASS)   | Next.js `16.5.3` Turbopack production build succeeds cleanly (23 routes compiled).                                                                                         |
| `pnpm format:check`                                         | `1` (**FAIL**) | Prettier flags **37 unformatted files** — blocks `.github/workflows/ci.yml` (`H-03`).                                                                                      |
| Secret & Git History Scan                                   |   `0` (PASS)   | Zero `.env`, `.dev.vars`, `.sqlite`, `.db`, JWT secrets, password hashes, or API keys in working tree or full Git history.                                                 |

---

## 2. Deep Audit of Codex UI (`v1.0.1`)

### 2.1 Arabic RTL & Libyan Design System Compliance

- **Physical Directional CSS Ban:** **PASS (100%).** Exhaustive AST ESLint + regex grep across `apps/web/src/**` (TSX, TS, and CSS) confirmed **zero** occurrences of `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `margin-left/right`, `padding-left/right`, `border-left/right`, `letter-spacing`/`tracking-*`, or `italic`. Logical properties (`border-inline-start`, `padding-inline-start`, `inset-inline-start`, `margin-block`, `text-start`, `text-align: start`) and directional mirroring (`rtl:-scale-x-100` on launch arrow in `apps/web/src/app/(game)/setup/page.tsx:116`) are used properly.
- **Typography & Libyan Identity:** **PASS.** `<html lang="ar" dir="rtl">` is set at the root (`apps/web/src/app/layout.tsx:34-37`) with `Reem Kufi` (`--font-reem-kufi`) and `IBM Plex Sans Arabic` (`--font-ibm-plex-arabic`), `line-height >= 1.6`, `GhadamesBackdrop` at `4.5%` opacity (`<= 6%` rule), `TripoliArchFrame` framing `QuestionModal`, and Libyan flag colors restricted strictly to confetti micro-particles in `ResultsView` (`apps/web/src/components/game/results-view.tsx:19`).
- **WCAG Contrast Verification:** **PASS.** All 6 team color tokens in `apps/web/src/components/game/copy-ar.ts:106-113` (`#2ec4b6`, `#f59e0b`, `#89bcff`, `#79e4aa`, `#ff9990`, `#cbadff`) achieve **≥6.4:1** contrast against `#16305a` (`--color-surface-2`) and **≥8.5:1** against `#0a1628` (`--color-bg`) on solid `.pill` / primary award buttons.
- **Western Digits & `<bdi>` Isolation:** **MOSTLY PASS** in game components via `<Num n={...} />` (`apps/web/src/components/ui/badge.tsx:2-8`), with minor spacing/admin gaps logged in `L-01`.
- **Responsive Viewports (`390×844` Phone & `1920×1080` Smart TV):**
  - `390×844` Phone: `.duo` collapses cleanly to `1fr`, `.draft` to `2` columns, and `.board` uses horizontal `scroll-snap-type: x mandatory` (`repeat(6, 40%)`) without page overflow; all interactive controls enforce `min-width: 44px; min-height: 44px` and `3px solid var(--color-gold)` `:focus-visible` rings.
  - `1920×1080` Smart TV: Applies `5vh 5vw` safe-area padding and `font-size: max(28px, 1.45vw)`, though adding `.rules-bar` brings total `/play` vertical height to `~1070px–1120px` (`L-02`).
- **Category Cover URLs:** `CategoryCard` (`category-card.tsx:21`) and `GameBoard` column headers (`game-board.tsx:36`) render `/api/media/categories/<file>` via `Cover` (`cover.tsx:4-22`) with graceful `onError` fallback to `<Crest />`. Admin category covers have a 100-item media pagination bug (`M-02`).

### 2.2 `v1.0.1` Rules Modal, Pre-Reveal Clarity & Reveal Award Wiring vs `@sjl/game-engine`

- **`قوانين اللعبة` (`apps/web/src/components/game/rules.tsx` & `copy-ar.ts:43-76`):** **PASS.** Accessible on `/setup`, `/play` (`categoryDraft`, `board`, `finished`), and inside `QuestionModal`. Descriptions accurately reflect `6×6` board structure, alternating turns regardless of score, dynamic `answerSeconds` / `stealSeconds` / `stealEnabled` settings, `callFriendBonusSeconds`, single-lifeline-per-question & once-per-match rules, `دبّلها` base-points-only steal rule, undo, and sudden-death tie-breaker. Opening `Rules` inside `QuestionModal` passes `onChange={setReading}` -> `TimerRing suspended={reading}`, cleanly freezing the countdown timer while reading rules.
- **Pre-Reveal (`cellSelected`) Turn & `دبّلها` Clarity (`question-modal.tsx:39-67, 111-125`, `lifeline-bar.tsx:9-29`):** **PASS.** Conceals prompt, media, and timer prior to `SHOW_QUESTION`; displays team-colored `دور <TeamName>` badge; renders dedicated `دبّلها (200 ← 400 نقطة)` button with `aria-pressed`, `✓ مفعّلة` / `مُستخدمة` states, and pre-reveal timing hint.
- **Reveal Owner-vs-Steal Award Wiring (`award-sheet.tsx:5-57`):** **95% PASS, 1 Bug (`M-01`).** Correctly computes owner points (`c.tier * 2` when `doubled`, else `c.tier`) vs steal points (`c.tier` base points + `"النقاط الأساسية فقط"` note when `doubled`) and `none` (`0`), matching `reduceMatchState` polarity. **Bug (`M-01`):** `AwardSheet` still renders the `"⚡ سرق الإجابة"` button even when `s.settings.stealEnabled === false`, and `@sjl/game-engine` accepts it.

### 2.3 Frontend Security, Admin RBAC & Dead Code Hygiene

- **XSS & DOM Safety:** **PASS.** Zero `dangerouslySetInnerHTML` or unsafe HTML sinks. External source links in `review-queue.tsx:208-218` validate `/^https?:\/\//i.test(source.url)` and set `target="_blank" rel="noopener noreferrer"`.
- **CSRF & Session Handling:** **PASS** on API requests (`credentials: "include"`, `SameSite=Strict`, `HttpOnly`, server-side `verifyCsrfOrigin` on mutating `/api/admin/*` endpoints). Missing server/edge page middleware logged as `H-04`.
- **Admin RBAC Leaks:** Status transitions (`approved`, `rejected`, `retired`), initial `approved` creation option, and `/admin/categories` mutations are properly disabled for `editor` in the UI and blocked with `403` on the server. **However**, `editor` is still allowed to edit **already-`approved`** questions in-place via `PATCH /api/admin/questions/[id]` without demoting `status` to `pending_review` (`H-02`).
- **Dead / Mock Code:** `samples.ts` is gated behind explicit user-triggered offline fallback (`demo: true`) in `Draft`, **except** `apps/web/src/components/admin/category-options.tsx:2` imports `catalog` from `../game/samples`, leaking stale demo category titles into Admin dropdowns and breaking custom categories (`H-05`). `.arena .symbol` in `game.css:201-217` is unused dead CSS (`L-06`).

---

## 3. Severity-Ranked Findings & Remediation Steps

### CRITICAL

#### `C-01` — Hardcoded Production JWT Secret Fallback Allows Admin Session Forgery

- **Owner:** Antigravity (`apps/web/src/server/**`)
- **Location:** `apps/web/src/server/db.ts:14-19`
- **Evidence:**
  ```ts
  const jwtSecret =
    typeof envRecord["ADMIN_JWT_SECRET"] === "string" &&
    envRecord["ADMIN_JWT_SECRET"].length >= 16
      ? envRecord["ADMIN_JWT_SECRET"]
      : "local-dev-only-change-in-production-secret";
  ```
- **Risk:** If `ADMIN_JWT_SECRET` is unset, misnamed, or `<16` chars in Cloudflare Workers production, the Worker silently signs and verifies admin `HS256` JWT cookies using the public string `"local-dev-only-change-in-production-secret"`. Any attacker can mint an `owner` JWT offline and take complete control of `/api/admin/*`. Additionally, `HS256` secrets should enforce `>= 32` characters (`256` bits) as documented in `.dev.vars.example`.
- **Fix Steps:**
  1. In `apps/web/src/server/db.ts`, inspect `envRecord["ADMIN_JWT_SECRET"]` (requiring `typeof secret === "string" && secret.length >= 32`).
  2. Allow a dev-only fallback **only** when `envRecord["NEXTJS_ENV"] === "development"`; otherwise throw an explicit configuration error (`throw new Error("CRITICAL: ADMIN_JWT_SECRET (>=32 chars) is required in production.")`) so misconfigured deployments fail closed (`500`) rather than accepting forged tokens.

#### `C-02` — Same-Origin Stored XSS Risk via Unsandboxed SVG Serving on `/api/media/[...key]`

- **Owner:** Antigravity (`apps/web/src/app/api/**`, `apps/web/next.config.ts`, `docs/**`)
- **Location:** `apps/web/src/app/api/media/[...key]/route.ts:22-30`, `apps/web/next.config.ts:12-23`, `scripts/seed-local.mjs:50`, `docs/DEPLOY_CLOUDFLARE.md:64-73`
- **Evidence:**
  - `GET /api/media/[...key]` echoes `object.httpMetadata?.contentType ?? "application/octet-stream"` on the application's primary origin without a restrictive per-route `Content-Security-Policy`.
  - Global CSP on `/(.*)` in `apps/web/next.config.ts:14` permits `script-src 'self' 'unsafe-inline'`.
  - Category covers include `.svg` files (`categories/general.svg`, `categories/lib-proverbs.svg`). Any SVG object in R2 containing `<script>` or event handlers (via future seed/R2 upload or compromised asset) opened directly at `/api/media/...` executes arbitrary inline JavaScript same-origin with access to `/api/admin/*` (since `SameSite=Strict` cookies are sent on same-origin requests).
  - Additionally, the production R2 upload loop in `docs/DEPLOY_CLOUDFLARE.md:64-73` omits `--content-type`, causing R2 to store `application/octet-stream` metadata in production.
- **Fix Steps:**
  1. In `apps/web/src/app/api/media/[...key]/route.ts`, set `headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; sandbox")` on every response.
  2. Allowlist outbound `Content-Type` values in `/api/media/[...key]/route.ts` to `image/webp`, `image/jpeg`, `image/png`, `image/avif`, and (for `categories/*.svg` only) `image/svg+xml`; fall back to extension-derived safe MIME or `415` instead of raw `httpMetadata`.
  3. Update `docs/DEPLOY_CLOUDFLARE.md:64-73` to pass explicit `--content-type` (`image/jpeg` for `.jpg`, `image/svg+xml` for `.svg`) during `wrangler r2 object put`.

---

### HIGH

#### `H-01` — Root Route `/` Still Serves P0 "Coming Soon" Status Page With No Link or Redirect to `/setup`

- **Owner:** Antigravity (`apps/web/src/app/page.tsx`)
- **Location:** `apps/web/src/app/page.tsx:9-85`
- **Evidence:** Visiting `/` renders `ar.home.statusBanner` (`"قريب إن شاء الله — قاعدين نجهزوا في اللعبة"`) and D1/R2 status dots with **zero navigation links, CTAs, or redirect to `/setup` or `/play`**. Users visiting the root domain in a browser are stranded unless they manually enter `/setup`.
- **Fix Steps:**
  1. Either redirect `/` directly to `/setup` (or render a polished RTL landing hero CTA `<Link href="/setup">يلا نبدوا</Link>` + subtle `/admin/login` link per `rtl-design-system` Screen Inventory #1), moving the bindings health check exclusively to `/api/health` (and updating `e2e/smoke.spec.ts` accordingly).

#### `H-02` — Admin RBAC / Human-Publishing-Gate Bypass: `editor` Can Edit Live `approved` Questions In-Place

- **Owner:** Antigravity (`apps/web/src/app/api/admin/questions/[id]/route.ts`, `packages/db/src/repositories.ts`) & Codex (`apps/web/src/components/admin/review-queue.tsx`)
- **Location:** `apps/web/src/app/api/admin/questions/[id]/route.ts:45-96`, `packages/db/src/repositories.ts:392-450`, `apps/web/src/components/admin/review-queue.tsx:225`
- **Evidence:**
  - Golden Rule #5 and `.agents/rules/security-and-admin.md:9-10` mandate that `owner` is the **sole role allowed to publish (`approved`)** content.
  - However, `PATCH /api/admin/questions/[id]` permits `["owner", "editor"]` and mutates `promptText`, `answerText`, `acceptableAnswers`, `tier`, `categoryId`, and `sources` directly on an already-`approved` question while keeping `status = 'approved'`.
  - In `review-queue.tsx:225`, `<button onClick={() => edit(q)}>{l.edit}</button>` is enabled for `editor` on `approved` questions.
- **Fix Steps:**
  1. **Backend (Required):** In `PATCH /api/admin/questions/[id]/route.ts` / `updateAdminQuestion()`, fetch the target question's current `status`. If `guard.session.role !== "owner"` and `current.status === "approved"` (or `"retired"`), either automatically transition `status` back to `"pending_review"` (clearing `reviewedBy`) and record the demotion in `admin_audit_log`, or reject with `403 FORBIDDEN`.
  2. **Frontend (Codex):** In `review-queue.tsx:225` / `question-form.tsx`, inform `editor` users that editing an `approved` question re-queues it as `pending_review` (or disable direct edit if blocked).

#### `H-03` — GitHub Actions CI Fails on `origin/main` (`v1.0.1`) at `pnpm format:check`

- **Owner:** Antigravity (root formatting & CI)
- **Location:** `.github/workflows/ci.yml:30-31` (37 files across `.agents/tasks/**`, `apps/web/**`, `packages/**`, `content/questions/**`, `docs/**`, `README.md`)
- **Evidence:** Running `pnpm format:check` exits with code `1` (`Code style issues found in 37 files. Run Prettier with --write to fix.`), causing GitHub Actions CI to fail before reaching `typecheck`, `test`, `build`, or `test:e2e`.
- **Fix Steps:**
  1. Run `pnpm format` across owned files (coordinating with Codex for `apps/web/public/sfx/LICENSES.md` or formatting on a dedicated chore merge) and verify `pnpm format:check` exits `0`.

#### `H-04` — Missing Next.js Edge/Server Middleware Defense-in-Depth for `/admin/*`

- **Owner:** Antigravity (`apps/web/src/middleware.ts` or `proxy.ts`)
- **Location:** `apps/web/src/app/admin/layout.tsx:1-6`, `apps/web/src/components/admin/session.tsx:31-42`
- **Evidence:** `.agents/rules/security-and-admin.md:20-22` requires guarding `/admin` pages and `/api/admin/*` routes in **both** Next.js middleware **and** route handlers. Currently, no middleware exists: `/admin/questions`, `/admin/categories`, and `/admin/media` ship statically prerendered (`○ Static`) HTML/JS bundles (`200 OK`) to unauthenticated visitors and rely solely on client-side `useEffect` (`GET /api/admin/auth/me`) to redirect.
- **Fix Steps:**
  1. Add `apps/web/src/middleware.ts` (or Next.js 16 `proxy.ts`) matching `["/admin/:path*", "/api/admin/:path*"]`.
  2. Skip `/admin/login` and `/api/admin/auth/login`; for all other matched paths, verify `sjl_admin_session` using `verifyAdminSession()` (`jose` Web Crypto is Edge/Workers-compatible). Redirect unauthenticated `/admin/*` page requests (`302`) to `/admin/login` and return `401` JSON for `/api/admin/*`, preserving route-level `requireAdmin()` checks as Layer 2.

#### `H-05` — Custom Categories Created in `/admin/categories` Fail Across Admin Dropdowns & Question APIs

- **Owner:** Antigravity (`packages/content-schema/src/index.ts`, `apps/web/src/app/api/admin/questions/**`) & Codex (`apps/web/src/components/admin/category-options.tsx`)
- **Location:** `apps/web/src/components/admin/category-options.tsx:1-9`, `packages/content-schema/src/index.ts:18, 63`, `apps/web/src/app/api/admin/questions/[id]/route.ts:15`
- **Evidence:**
  1. `POST /api/admin/categories` allows an `owner` to create new category slugs (`/^[a-z0-9-]+$/`).
  2. However, `CategoryOptions` (`category-options.tsx:1-9`) hardcodes `CATEGORY_IDS` and reads display labels from `../game/samples` (which also displays outdated P2 names like `"كرة القدم"` instead of `"الكورة الليبية والعالمية"`). New categories never appear in `/admin/questions` filters, `QuestionForm`, or `/admin/media`.
  3. Worse, `POST /api/admin/questions` and `PATCH /api/admin/questions/[id]` validate `categoryId` via `z.enum(CATEGORY_IDS)`, rejecting (`400`) any question created for a dynamic category, while omitting a DB foreign-key existence check.
- **Fix Steps:**
  1. **Backend (Antigravity):** Widen API question schemas to accept `/^[a-z0-9-]{2,48}$/` and verify category existence in D1 (`categories` table) before inserting/updating questions (keeping `z.enum(CATEGORY_IDS)` strictly for static `content/questions/*.json` file validation if desired).
  2. **Frontend (Codex):** Update `CategoryOptions` to load live categories from `GET /api/admin/categories` (falling back to `CATEGORY_IDS` only while loading).

#### `H-06` — Playwright E2E Suite Covers Only `/` Smoke Check (0% Automated E2E Coverage of Game & Admin Flows)

- **Owner:** Antigravity (`e2e/**`, `playwright.config.ts`, `.github/workflows/ci.yml`)
- **Location:** `e2e/smoke.spec.ts:1-32`, `playwright.config.ts:9-18`, `.github/workflows/ci.yml:47-51`
- **Evidence:** `.agents/rules/testing-and-qa.md:29-46` mandates Playwright E2E + `axe-core` suites across all 5 viewports for: (1) Full match flow, (2) Lifelines (`دبّلها`, `اتصل بصاحبك`, `جاوب إجابتين`), (3) Tie-breaker, (4) Admin RBAC & publishing flow, and (5) `localStorage` refresh persistence. Currently `e2e/` contains only `smoke.spec.ts` on `/`, `ci.yml` does not run `pnpm db:seed:local` before `pnpm test:e2e`, and `playwright.config.ts` lacks failure artifacts (`screenshot: "only-on-failure"`, `video: "retain-on-failure"`) and action/navigation timeouts per `e2e-testing` best practices.
- **Fix Steps:**
  1. Add `pnpm db:seed:local` step in `.github/workflows/ci.yml` prior to `pnpm test:e2e` (with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` set in CI `.dev.vars`).
  2. Configure `screenshot: "only-on-failure"`, `video: "retain-on-failure"`, `actionTimeout: 10_000`, and `navigationTimeout: 30_000` in `playwright.config.ts`, and upload `playwright-report/` + `test-results/` on CI failure.
  3. Add modular Page-Object E2E specs under `e2e/` (`game-flow.spec.ts`, `lifelines-and-tiebreaker.spec.ts`, `admin-rbac.spec.ts`, `persistence-and-a11y.spec.ts`) asserting zero `overflow-x` and zero serious/critical `axe-core` violations across all 5 viewports.

---

### MEDIUM

#### `M-01` — `AwardSheet` & `@sjl/game-engine` Permit Steal Awards When `stealEnabled === false`

- **Owner:** Antigravity (`packages/game-engine/src/reducer.ts`) & Codex (`apps/web/src/components/game/award-sheet.tsx`)
- **Location:** `apps/web/src/components/game/award-sheet.tsx:31-45`, `packages/game-engine/src/reducer.ts:411-440`
- **Evidence:** When `s.settings.stealEnabled` is `false`, `QuestionModal` and `Rules` state `"فرصة السرقة مقفلة في هالمباراة"`, and `stealActive` is skipped. Yet in `reveal`, `AwardSheet` unconditionally renders the `"⚡ سرق الإجابة — <RivalTeam>"` button, and `reduceMatchState` (`case "AWARD"`) awards `activeCell.tier` points to `otherTeam(state.activeTeam)` without checking `state.settings.stealEnabled`.
- **Fix Steps:**
  1. **Engine (Antigravity):** In `packages/game-engine/src/reducer.ts` (`case "AWARD"` in `reveal`), if `!state.settings.stealEnabled && action.to !== "none" && action.to !== state.activeTeam`, return `err({ code: "STEAL_DISABLED", message: "Cannot award steal points when stealEnabled is false." })` + add TDD unit test in `reducer.test.ts`.
  2. **UI (Codex):** In `apps/web/src/components/game/award-sheet.tsx:31`, render the rival steal `<Button>` only when `s.settings.stealEnabled` is `true`.

#### `M-02` — `/admin/categories` Cover Art Breaks & Silently Wipes `coverMediaId` Beyond 100 Uploaded Media Assets

- **Owner:** Antigravity (`packages/db/src/repositories.ts`) & Codex (`apps/web/src/app/admin/categories/page.tsx`)
- **Location:** `packages/db/src/repositories.ts:535-548, 624`, `apps/web/src/app/admin/categories/page.tsx:30-34, 80, 175-182`
- **Evidence:** `listMediaRecords()` has a hardcoded `LIMIT 100` (`ORDER BY created_at DESC`). Because `/admin/categories` resolves cover thumbnails by looking up `c.coverMediaId` inside `GET /api/admin/media`, once >90 new images are uploaded, the 10 oldest seeded category covers (`media-cat-*`) drop out of the response. Thumbnails disappear, and opening + saving a category in the Edit modal submits `cover = ""` (`null`), permanently unlinking the category's cover in D1.
- **Fix Steps:**
  1. **Backend (Antigravity):** `LEFT JOIN media` inside `listAllAdminCategories()` (`packages/db/src/repositories.ts:535`) to return `coverMediaUrl` directly on each admin category record.
  2. **Frontend (Codex):** Use `c.coverMediaUrl` in `categories/page.tsx:80`, and ensure `<select name="cover">` preserves `current.coverMediaId` as an `<option>` even if it is not in the recent `media` page.

#### `M-03` — PWA Web App Manifest Missing Required `icons` Array

- **Owner:** Antigravity (`apps/web/src/app/manifest.ts`, `apps/web/public/brand/`)
- **Location:** `apps/web/src/app/manifest.ts:4-18`, `apps/web/src/app/layout.tsx:19-22`
- **Evidence:** `manifest.ts` defines `name`, `short_name`, `start_url: "/setup"`, `display: "standalone"`, `dir: "rtl"`, `lang: "ar"`, and colors, but omits `icons`. Chromium/Android/Lighthouse PWA installability checks require at least `192×192` and `512×512` icons in `manifest.webmanifest`. Root `app/layout.tsx` also lacks `icons` metadata (only `(game)/layout.tsx` and `admin/layout.tsx` re-export `siteIcon`).
- **Fix Steps:**
  1. Place `icon-192.png` and `icon-512.png` (plus maskable icon and SVG favicon) in `apps/web/public/brand/`, reference them in `apps/web/src/app/manifest.ts` `icons: [...]`, and add `icons` metadata to `apps/web/src/app/layout.tsx`.

#### `M-04` — Duplicate Question IDs Silently Ignored With `201 Created` on Admin Create

- **Owner:** Antigravity (`packages/db/src/repositories.ts`, `apps/web/src/app/api/admin/questions/route.ts`)
- **Location:** `packages/db/src/repositories.ts:495-529`, `apps/web/src/app/api/admin/questions/route.ts:76-112`
- **Evidence:** `insertQuestionWithSources()` uses `.onConflictDoNothing()`. When an admin creates a question via `POST /api/admin/questions` with an already-existing `id`, D1 discards the write silently while the API returns `201 Created` and logs a false `create_question` audit entry.
- **Fix Steps:**
  1. Check for existing `questions.id` in `POST /api/admin/questions` and return `409 CONFLICT` (`DUPLICATE_QUESTION_ID`) when the ID already exists (keep `onConflictDoNothing` or report `skippedCount` explicitly in bulk import / seed helpers).

#### `M-05` — Unguarded `localStorage` Calls Can Crash React Render Tree in Restricted WebViews

- **Owner:** Codex (`apps/web/src/hooks/**`, `apps/web/src/app/(game)/play/page.tsx`)
- **Location:** `apps/web/src/hooks/use-countdown.ts:10, 22, 33`, `apps/web/src/hooks/use-sfx.ts:13, 31, 50`, `apps/web/src/app/(game)/play/page.tsx:36`
- **Evidence:** Direct `localStorage.getItem` / `setItem` / `removeItem` + `JSON.parse` calls lack `try/catch`. In Smart TV browsers, iOS Private Browsing, or storage-restricted iframes/WebViews where `localStorage` throws `SecurityError` or `QuotaExceededError`, rendering `Setup`, `Play`, or `TimerRing` throws an uncaught synchronous exception.
- **Fix Steps:**
  1. Wrap `localStorage` read/write/remove operations in a tiny safe storage helper with `try/catch` fallback to in-memory state.

#### `M-06` — Incomplete CSP & Missing HSTS Header in `next.config.ts`

- **Owner:** Antigravity (`apps/web/next.config.ts`)
- **Location:** `apps/web/next.config.ts:4-40`
- **Evidence:** Both `securityHeaders` and `adminHeaders` CSP strings omit `object-src 'none'`, `base-uri 'self'`, and `form-action 'self'`, and `securityHeaders` omits `Strict-Transport-Security`.
- **Fix Steps:**
  1. Append `"object-src 'none'"`, `"base-uri 'self'"`, and `"form-action 'self'"` to both CSP arrays in `apps/web/next.config.ts`, and add `{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }`.

#### `M-07` — Non-Distributed/Unbounded Login Rate Limiter & `wrangler.jsonc` Production Config Gaps

- **Owner:** Antigravity (`apps/web/src/server/auth/csrf.ts`, `apps/web/wrangler.jsonc`)
- **Location:** `apps/web/src/server/auth/csrf.ts:28-46`, `apps/web/src/app/api/admin/auth/login/route.ts:39-43`, `apps/web/wrangler.jsonc:21, 31-33`
- **Evidence:**
  1. `loginBuckets` is an unbounded in-memory `Map` per Worker isolate (resets on isolate recycle, doesn't share state across PoPs, and never evicts expired keys unless re-queried).
  2. `apps/web/wrangler.jsonc:21` still has placeholder `database_id: "00000000-0000-0000-0000-000000000000"` (must be replaced before `pnpm deploy`), and `observability` (`line 31`) lacks `"traces": { "enabled": true }` recommended by Cloudflare Workers production rules.
- **Fix Steps:**
  1. Prune expired entries and cap `loginBuckets.size` (e.g., `MAX_BUCKETS = 5000`) in `csrf.ts`, and document a Cloudflare WAF Rate Limiting rule for `/api/admin/auth/login` in `docs/DEPLOY_CLOUDFLARE.md`.
  2. Add `"traces": { "enabled": true }` under `"observability"` in `apps/web/wrangler.jsonc`, and replace `database_id` during Cloudflare production provisioning.

#### `M-08` — Full-Table D1 Scans & Missing Foreign-Key Indexes in `@sjl/db`

- **Owner:** Antigravity (`packages/db/src/**`)
- **Location:** `packages/db/src/repositories.ts:136-180, 345-370`, `packages/db/src/schema.ts:44-84`
- **Evidence:**
  1. `getApprovedQuestionsByCategories()` fetches every approved question in D1 and filters `categoryId` in JS instead of SQL `inArray(questions.categoryId, categoryIds)`.
  2. `listAdminQuestions()` executes `db.select().from(questionSources)` (reading every source row in D1 on every filtered admin query) with no pagination.
  3. `schema.ts` defines no secondary indexes on `questions(category_id, status, tier)` or `question_sources(question_id)`.
- **Fix Steps:**
  1. Filter `questions.categoryId` and `questionSources.questionId` in SQL using `inArray(...)`, and generate a new additive Drizzle migration (`0001_*.sql`) adding indexes on `questions(category_id, status, tier)` and `question_sources(question_id)`.

---

### LOW

#### `L-01` — Split i18n Dictionaries & Minor `<bdi>` / Spacing Polish

- **Owner:** Shared (`apps/web/src/lib/i18n/ar.ts`, `apps/web/src/components/game/copy-ar.ts`, `apps/web/src/components/admin/labels.ts`)
- **Location:** `apps/web/src/app/(game)/play/page.tsx:68-71`, `apps/web/src/components/admin/bulk-import.tsx:65, 70`, `apps/web/src/components/admin/review-queue.tsx:167`, `apps/web/src/app/admin/categories/page.tsx:64, 90`
- **Evidence:**
  1. In `play/page.tsx:68-71`, `<bdi>{team.name}</bdi><bdi dir="ltr"><Num n={picked.length} /> / <Num n={6} /></bdi>` lacks a space/separator (`" · "`) between team name and counter (`الفريق الأول0 / 6`).
  2. Admin counts (`importedCount`, `filtered.length`, `rows?.length`, `c.sortOrder`) render raw JS numbers without `<Num>` / `<bdi dir="ltr">`.
  3. UI strings live across 3 files (`lib/i18n/ar.ts`, `components/game/copy-ar.ts`, `components/admin/labels.ts`) due to parallel file-ownership boundaries.
- **Fix Steps:** Insert `" · "` before `<bdi dir="ltr">` in `play/page.tsx:69`, wrap admin numeric counters in `<Num n={...} />`, and optionally re-export unified copy from `src/lib/i18n/ar.ts`.

#### `L-02` — Smart TV (`1920×1080`) Vertical Height Budget Near `1080px` Limit With `.rules-bar`

- **Owner:** Codex (`apps/web/src/styles/game.css`)
- **Location:** `apps/web/src/styles/game.css:334-345, 603-612`
- **Evidence:** At `1920×1080`, `5vh` top/bottom padding (`108px`) + `.rules-bar` (`~55px`) + `Scoreboard` (`~95px–130px`) + `6×6` board (`3.3em + 6 × 8.2vh + gaps ≈ 740px`) + footer (`~72px`) totals `~1070px–1105px`, which can introduce a small vertical scrollbar on 1080p TVs when lifeline chips wrap.
- **Fix Steps:** At `@media (min-width: 1600px)`, tighten `.board section` row height slightly from `8.2vh` to `7.4vh` (or float `.rules-bar` inline with the footer/header) so the entire stage fits comfortably under `1080px`.

#### `L-03` — Missing `onError` Fallback on Question Media `<Image>` & Hidden `mediaId` on Question Create

- **Owner:** Codex (`question-modal.tsx`, `question-form.tsx`) & Antigravity (`apps/web/src/app/api/admin/questions/route.ts`)
- **Location:** `apps/web/src/components/game/question-modal.tsx:57-65`, `apps/web/src/components/admin/question-form.tsx:149-168`, `apps/web/src/app/api/admin/questions/route.ts:76-102`
- **Evidence:** Unlike `Cover`, `QuestionModal`'s `<Image src={q.mediaUrl} />` has no `onError` fallback if R2 media fails offline; and `QuestionForm` only exposes the `mediaId` input when editing an existing question (`original` truthy) because `POST /api/admin/questions` does not accept `mediaId` yet.
- **Fix Steps:** Add `onError` hide/fallback state to `QuestionModal`'s `<Image>`, accept optional `mediaId` in `POST /api/admin/questions`, and show the `mediaId` input on both Create and Edit in `QuestionForm`.

#### `L-04` — `UNDO` After Early `END_MATCH` Reverts the Last Awarded Cell Alongside Match End

- **Owner:** Antigravity (`packages/game-engine/src/reducer.ts`)
- **Location:** `packages/game-engine/src/reducer.ts:500-566`, `apps/web/src/app/(game)/play/page.tsx:90-94`
- **Evidence:** `END_MATCH` transitions `board -> finished | tieBreaker` without pushing a `MatchHistorySnapshot`. Clicking `"تراجع عن آخر نتيجة"` on `ResultsView` after an early `END_MATCH` pops the previous cell's award snapshot rather than merely cancelling `END_MATCH`.
- **Fix Steps:** Push a pre-`END_MATCH` snapshot in `case "END_MATCH"` (or disable `UNDO` after manual `END_MATCH`) and add a unit test in `reducer.test.ts`.

#### `L-05` — Missing Admin Audit Log Viewer Page (`AuditTable`)

- **Owner:** Antigravity (`/api/admin/audit`) & Codex (`/admin/audit`)
- **Location:** `packages/db/src/repositories.ts:276-285`, `apps/web/src/components/admin/session.tsx:103-112`
- **Evidence:** All mutating admin APIs record immutable entries to `admin_audit_log`, and `listAuditLog()` + `AdminAuditListData` already exist, but no `GET /api/admin/audit` route or `/admin/audit` tab is exposed in the UI.
- **Fix Steps:** Add `GET /api/admin/audit` (`owner` only) calling `listAuditLog(db, 100)` and add an `"سجل المراجعة"` tab in `/admin`.

#### `L-06` — Leftover `.symbol` CSS & Next.js 16 Dev File Noise

- **Owner:** Codex (`apps/web/src/styles/game.css`) & Antigravity (`.gitignore`)
- **Location:** `apps/web/src/styles/game.css:201-217`, `.gitignore`
- **Evidence:** `.arena .symbol` (`Georgia, serif`) is unused after `Cover` art replaced letter symbols; `next dev` in Next.js 16.5.3 auto-generates untracked `apps/web/AGENTS.md`.
- **Fix Steps:** Remove `.symbol` rules in `game.css:201-217` and add `apps/web/AGENTS.md` to `.gitignore` (or commit it intentionally).

---

## 4. Recommended Parallel Pre-Launch Remediation Plan (Zero File Conflicts)

1. **Antigravity Branch (`gemini/p5-prelaunch-hardening`):**
   - Fix `C-01` (`db.ts` fail-closed `ADMIN_JWT_SECRET >= 32`), `C-02` (sandboxed CSP + MIME allowlist on `/api/media/[...key]` + `DEPLOY_CLOUDFLARE.md` `--content-type`), `H-01` (`/` landing CTA or redirect to `/setup`), `H-02` (demote/guard `approved` edits by `editor` in `PATCH /api/admin/questions/[id]`), `H-03` (`pnpm format`), `H-04` (`middleware.ts` / `proxy.ts` edge JWT guard for `/admin/*`), `H-05` (dynamic `categoryId` DB validation + `coverMediaUrl` join for `M-02`), `H-06` (full 5-viewport Playwright E2E suite + CI `db:seed:local`), `M-01` (engine `STEAL_DISABLED` guard on `AWARD`), `M-03` (PWA icons in `manifest.ts`), `M-04` (`409` on duplicate question ID), `M-06` (CSP `object-src`/`base-uri`/`form-action` + HSTS), `M-07` (`csrf.ts` cap + `wrangler.jsonc` traces), `M-08` (SQL `inArray` + D1 indexes), and `L-04`/`L-06`.
2. **Codex Branch (`codex/p5-audit-fixes`):**
   - Fix `M-01` (hide steal button in `AwardSheet` when `!s.settings.stealEnabled`), `H-02` (`review-queue.tsx` editor notice/guard on `approved` rows), `H-05` & `M-02` (`CategoryOptions` + `categories/page.tsx` live categories & `coverMediaUrl`), `M-05` (safe `localStorage` wrapper in `use-countdown.ts` & `use-sfx.ts`), and `L-01`/`L-02`/`L-03`/`L-06` (`play/page.tsx` separator, TV `7.4vh` row height, `QuestionModal` image `onError`, dead `.symbol` CSS removal, `LICENSES.md` newline).
