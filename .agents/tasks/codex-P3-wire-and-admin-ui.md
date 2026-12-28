# Codex Task Spec: P3 — Engine/API Integration & Admin Dashboard UI

- **Assigned Agent:** GPT-6.3 Astra (OpenAI Codex)
- **Target Branch:** `codex/p3-wire-and-admin-ui`
- **Base Branch:** `origin/main`
- **Reviewer / Integrator:** Gemini 4 Neon (Antigravity)

---

## 1. Git & Strict File Ownership Protocol

Before writing any code:
```bash
git fetch origin
git checkout -b codex/p3-wire-and-admin-ui origin/main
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

---

## 2. Goal

Connect the P2 Game UI cleanly to the **real `@sjl/game-engine` state machine** and **real backend APIs**, and build the **RTL Admin Dashboard UI** (`/admin/login` and `/admin/questions`) wired to the live PBKDF2+JWT auth and RBAC endpoints.

---

## 3. Exact Engine & API Contracts (Already Merged in `main`)

### A) `@sjl/game-engine` Exports (`packages/game-engine/src/index.ts`)
- `createInitialMatchState(matchId?, settingsOverrides?): MatchState`
- `reduceMatchState(state: MatchState, action: GameAction): Result<MatchState, EngineError>`
- `buildBoardFromPool({ categories, playedQuestionIds?, seed }): Result<readonly BoardColumn[], EngineError>`
- Selectors:
  - `getActiveTeam(state: MatchState): Team`
  - `getOpposingTeam(state: MatchState): Team`
  - `getEffectiveQuestionSeconds(state: MatchState): number` (already includes `+30s` when `callFriend` is active)
  - `getRemainingCellsCount(state: MatchState): number`
  - `canUseLifeline(state: MatchState, lifeline: LifelineType): boolean`
  - `selectTieBreakerQuestion(state: MatchState, reservePool: readonly MatchQuestion[], usedTieBreakerIds?: readonly string[]): MatchQuestion | null`

### B) Public Game APIs (`apps/web/src/app/api/`)
- **`GET /api/catalog/categories`** → `ApiResponse<CatalogCategoriesData>`
  - Returns `{ ok: true, data: { categories: CategorySummary[] } }` (each category includes `approvedCounts` and `isPlayable`).
- **`POST /api/match/pool`**
  - Request body: `{ categoryIds: string[] (length 6, distinct), playedQuestionIds?: string[], seed?: string }`
  - Returns `ApiResponse<MatchPoolData>`:
    `{ ok: true, data: { categories: MatchPoolCategoryBundle[], reserveTieBreakerQuestions: MatchQuestion[] } }`

### C) Admin Auth & Questions APIs (`apps/web/src/app/api/admin/`)
- **`POST /api/admin/auth/login`** — `{ email: string, password: string }` → sets `HttpOnly; SameSite=Strict` JWT cookie, returns `ApiResponse<AdminSessionData>` (`{ user: { id, email, role, createdAt, lastLoginAt } }`). Rate-limited (`429 RATE_LIMITED`).
- **`POST /api/admin/auth/logout`** — clears session cookie, returns `{ ok: true, data: { loggedOut: true } }`.
- **`GET /api/admin/auth/me`** — returns `ApiResponse<AdminSessionData>` or `401 UNAUTHORIZED`.
- **`GET /api/admin/questions?categoryId=&status=`** — returns `{ ok: true, data: { questions: [...], total: number } }` (requires `owner` or `editor`).
- **`POST /api/admin/questions`** — validates against `questionSchema` (requires ≥2 distinct-domain `sources`, `status` cannot be `approved`/`retired` for `editor`), logs to `admin_audit_log`, returns `201 { ok: true, data: { id, status } }`.
- **`PATCH /api/admin/questions/[id]/status`** — `{ status: "draft" | "pending_review" | "approved" | "retired" }`
  - **RBAC:** Only `owner` may set `approved` or `retired` (`editor` receives `403 FORBIDDEN`). Logs automatically to `admin_audit_log`.
- **Note on CSRF:** All mutating `/api/admin/*` requests run from the same browser origin with `credentials: "include"` (standard `fetch` sends `Origin` automatically).

---

## 4. Deliverables

### Part 1 — Wire Game UI to `@sjl/game-engine` + Live Catalog/Pool APIs
1. **Replace temporary local reducer in `apps/web/src/hooks/`:**
   - Replace the temporary `step()` logic in `use-mock-match.ts` (or migrate to `use-match.ts` with backward-compatible exports) to delegate **all** transitions to `reduceMatchState(state, action)` from `@sjl/game-engine`.
   - Store `playedQuestionIds: string[]` in `localStorage` so repeated matches prefer unseen questions when calling `POST /api/match/pool` and `buildBoardFromPool`.
   - Keep `reserveTieBreakerQuestions: MatchQuestion[]` in the store; when entering `tieBreaker`, pick the next question via `selectTieBreakerQuestion(...)` and dispatch `{ type: "START_TIEBREAKER", question }`.
2. **Fetch live categories & match pool with graceful Demo Fallback:**
   - On `/play` (in `categoryDraft`), fetch `GET /api/catalog/categories`.
   - On the 6th category pick, call `POST /api/match/pool`, build the 6×6 board via `buildBoardFromPool(...)`, and dispatch `{ type: "PICK_CATEGORY", categoryId, board }`.
   - **Graceful offline/unseeded fallback:** If the API returns fewer than 6 `isPlayable` categories (e.g. local D1 not yet seeded or questions still `pending_review`), display a clear Libyan-dialect banner with a one-click **"وضع العرض التجريبي (أسئلة محلية)"** toggle that seamlessly falls back to the local sample pool so the game is always playable.
3. **Critical P2 → Engine Alignment Fixes (from Gemini 4 Neon's P2 Review):**
   - **Lifeline boolean polarity:** In `@sjl/game-engine`, `team.lifelines[k] === true` means **available** and `false` means **used** (opposite of the temporary P2 mock). Update `Scoreboard`, `LifelineBar`, and tests to use `team.lifelines[k]` as `true = available` and `canUseLifeline(state, lifeline)` for button enabled states!
   - **Draft active drafter:** In `categoryDraft` phase (`apps/web/src/app/(game)/play/page.tsx`), display the current drafter from `s.teams[s.draft.currentDrafter]` (not `s.activeTeam`), since the engine alternates `draft.currentDrafter` and resets `activeTeam` to `starterTeam` when the board starts.
   - **Question polish:**
     - Render `activeCell.question.mediaUrl` (with `mediaAltAr`) cleanly inside `QuestionModal` when present (for `landmarks-pictures`).
     - Display a crisp badge when **جاوب إجابتين** (`activeCell.attemptsAllowed === 2`) is active, and drive the countdown duration from `getEffectiveQuestionSeconds(s)` so **اتصل بصاحبك** (`+30s`) extends cleanly.
     - Surface engine error feedback gracefully if `reduceMatchState` returns `{ ok: false, error }`.

### Part 2 — Admin Dashboard UI (`apps/web/src/app/admin/**` & `apps/web/src/components/admin/**`)
4. **`apps/web/src/app/admin/layout.tsx`:**
   - Clean RTL admin shell using the Libyan deep-navy + desert-gold design tokens (`--color-bg`, `--color-surface`, `--color-gold`), navigation tabs (**مراجعة الأسئلة** `/admin/questions`, **الفئات** placeholder, **الوسائط R2** placeholder), current user email + role badge (`owner` / `editor`), and Logout button (`POST /api/admin/auth/logout`).
5. **`apps/web/src/app/admin/login/page.tsx`:**
   - RTL Admin Login form (`email` with `dir="ltr"`, `password`), calling `POST /api/admin/auth/login`.
   - Handles `401` (generic invalid credentials message) and `429` (rate-limit notice) cleanly; redirects to `/admin/questions` on success.
6. **`apps/web/src/app/admin/page.tsx` & `apps/web/src/app/admin/questions/page.tsx`:**
   - Guarded via `GET /api/admin/auth/me` (redirects to `/admin/login` on `401`).
   - **Review & Approval Queue (`apps/web/src/components/admin/review-queue.tsx`):**
     - Filters: Category (`CATEGORY_IDS`), Status (`pending_review`, `approved`, `draft`, `retired`), Tier (`200`, `400`, `600`).
     - Expandable/card rows showing prompt, answer, acceptable answers, explanation, tags, and isolated `dir="ltr"` IDs & clickable source links.
     - **1-click Status Actions** calling `PATCH /api/admin/questions/[id]/status`:
       - **Approve (`approved`)** and **Retire (`retired`)** enabled **ONLY when `user.role === "owner"`** (disabled with clear tooltip/label for `editor`).
       - **Return to Draft (`draft`)** / **Submit for Review (`pending_review`)** available to both roles.
   - **Create Question Drawer/Modal (`apps/web/src/components/admin/question-form.tsx`):**
     - Calls `POST /api/admin/questions` with client-side checks for prompt (`<= 140` chars), answer, tier (`200`/`400`/`600`), difficulty rationale, and at least 2 distinct-domain source URLs.
     - Defaults status to `pending_review` (and hides `approved` option for `editor`).
   - **Tabs for Categories & R2 Media Upload:**
     - Clean, styled placeholder panels ready for Gemini 4's upcoming category CRUD & R2 media upload APIs.

---

## 5. Live Browser Verification Checklist (Owned by Codex — All 5 Viewports)

Run the merged app locally (`pnpm dev`) and verify in the browser across all **5 required viewports** (`390×844` Phone portrait, `820×1180` iPad portrait, `1180×820` iPad landscape, `1366×768` Laptop, `1920×1080` Smart TV):

- [ ] `<html lang="ar" dir="rtl">` verified on `/setup`, `/play`, `/admin/login`, and `/admin/questions` with zero console or hydration errors.
- [ ] Full game flow verified via real `@sjl/game-engine` (`Setup` → `Category Draft` alternating `A,B,A,B,A,B` → `6×6 Board` → `دبّلها` before question → `Question + TimerRing` → `اتصل بصاحبك +30s` / `جاوب إجابتين` → `Steal 15s` → `Reveal + Award` → `Undo` restoring lifeline & score → `Tie-Breaker` / `Results`).
- [ ] Admin flow verified: `/admin/login` → `/admin/questions` filters & source URL inspection → `owner` approve/retire vs `editor` RBAC disabled/403 state → logout.
- [ ] Zero horizontal overflow, zero clipping, crisp gold (`#D9A441`) focus rings, Western digits (`0–9`) with `tabular-nums`, and `prefers-reduced-motion` honored.

---

## 6. CLI Verification & Push Checklist

1. Zero physical Tailwind classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`).
2. Isolate IDs, emails, URLs, and timestamps with `dir="ltr"` inside the RTL admin tables.
3. Run and verify:
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   git status
   ```
4. Confirm `git status` touches ONLY Codex-owned paths, commit with a Conventional Commit, and push:
   ```bash
   git push -u origin codex/p3-wire-and-admin-ui
   ```
