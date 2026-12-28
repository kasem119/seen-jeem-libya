# Seen Jeem Libya — Agent Governance (`AGENTS.md`)

**سين جيم ليبيا** (working title) is a modern, Arabic RTL, party-style team trivia board game inspired by _Seen Jeem_. Phase 1 delivers a local shared-screen / TV party MVP (no player login) plus a protected Admin Dashboard and verified trivia catalog. Phase 2 adds online multiplayer rooms with phone buzzers, a Libyan-dialect host voice, and optional monetization packs.

Full roadmap, architecture diagrams, and multi-model assignment live in [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md).

---

## Permanent Team Split & Strict File Ownership (Gemini 4 + Codex Only)

Claude models are permanently retired from this project. The entire project is built strictly by **Gemini 4 (Neon / Carbon / Helium) in Antigravity** and **GPT-6.3 Astra in OpenAI Codex**, working **in parallel via GitHub** with zero file conflicts.

### A) Antigravity Team — Gemini 4 Family (Branches: `gemini/<phase-task>`)

- **Gemini 4 Neon (Lead Architect, Orchestrator, Systems/Backend & Live QA Lead):**
  - Lead architecture, planning, writing `.agents/tasks/codex-*.md` specs, reviewing Codex branches, and merging verified work.
  - Builds **P0 Foundation**, pure-TypeScript **Game Engine** (`packages/game-engine`), shared contracts (`packages/shared`), Drizzle/D1/R2 database layer (`packages/db` + `apps/web/src/server/**`), API routes (`apps/web/src/app/api/**`), Admin Auth/RBAC (`PBKDF2` + `jose` JWT), performance optimization, and **Playwright / live browser RTL QA**.
- **Gemini 4 Carbon (Testing, Integration & Cross-Verification Engineer):**
  - Vitest unit tests (≥95% engine branch coverage), API integration tests, bug-fix iterations, and independent 2-source fact verification of Libyan trivia.
- **Gemini 4 Helium (Parallel Content Swarm & Fast Scaffolding):**
  - Parallel `run-workflow` / swarm workers drafting the 10 Libyan trivia categories (18+ verified questions each) matching `question.schema.json`, plus schema checks and repetitive boilerplate.
- **Antigravity Owned Files (STRICT — DO NOT touch Codex files after P0):**
  - `packages/game-engine/**`
  - `packages/shared/**`
  - `packages/db/**`
  - `packages/content-schema/**`
  - `apps/web/src/app/api/**`
  - `apps/web/src/server/**`
  - `content/**`
  - `e2e/**`
  - `.agents/**`
  - Root workspace, CI, and Cloudflare configuration files

### B) OpenAI Codex — GPT-6.3 Astra (Branches: `codex/<phase-task>`)

- **Role:** Lead Interactive Frontend, UI/UX, Libyan RTL Design System, Seen Jeem 6×6 Game Board, animations, SFX wiring, responsive TV/tablet/mobile polish, and Admin Dashboard UI.
- **Codex Owned Files (STRICT — DO NOT touch Antigravity files):**
  - `apps/web/src/components/**`
  - `apps/web/src/app/(game)/**`
  - `apps/web/src/app/admin/**`
  - `apps/web/src/styles/**`
  - `apps/web/src/hooks/**`
  - `apps/web/public/sfx/**`

---

## Mandatory GitHub Parallel Workflow

1. **Remote:** `origin` = `https://github.com/kasem119/seen-jeem-libya.git`.
2. **`main` branch:** Clean, verified integration branch only (never force-push `main`).
3. **Branch naming:**
   - **Antigravity (Gemini 4)** works on `gemini/<phase-task>` branches.
   - **Codex (GPT-6.3 Astra)** works on `codex/<phase-task>` branches.
4. **Before starting any task:**
   ```bash
   git fetch origin && git checkout -b <branch> origin/main
   ```
5. **After finishing any task:**
   - Run `pnpm typecheck` and relevant tests (`pnpm lint`, `pnpm test`).
   - Stage **ONLY** files inside your owned paths.
   - Make a Conventional Commit (e.g., `feat(engine): ...`, `feat(ui): ...`).
   - Push your branch: `git push -u origin <branch>`.
6. **Strict secret & build hygiene:** Never commit `.env`, `.dev.vars`, secrets, `node_modules`, `.next`, `.open-next`, or local `.wrangler` / SQLite DB files.

---

## Stack

- **Monorepo:** `pnpm` workspaces
- **Web / PWA:** Next.js (App Router), TypeScript (strict), Tailwind CSS v4, Zustand, `motion`
- **Hosting & Data (Cloudflare):** Workers via `@opennextjs/cloudflare`, D1 (Drizzle ORM + `drizzle-kit`), R2 (media), Durable Objects in a separate `apps/realtime` worker (Phase 2)
- **Validation & Auth:** Zod, `jose` (signed JWT sessions), Web Crypto PBKDF2-SHA256
- **Testing & Quality:** Vitest, Testing Library, Playwright + axe, ESLint, Prettier (`prettier-plugin-tailwindcss`)

## Monorepo Map

| Path                      | Responsibility                                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `apps/web`                | Next.js App Router app: game screens, Admin Dashboard, API route handlers, brand config (`src/config/brand.ts`)      |
| `apps/realtime`           | Phase 2 Durable Objects WebSocket room worker (separate from OpenNext worker)                                        |
| `packages/shared`         | Stable TypeScript domain contracts (Match state, Category, Question, Team, Lifeline, API response shapes, constants) |
| `packages/game-engine`    | Pure, framework-free TypeScript reducer & state machine (no React/DOM imports)                                       |
| `packages/db`             | Drizzle ORM schema, migrations, D1 client helpers, and typed repositories                                            |
| `packages/content-schema` | Zod schemas, inferred TS types, and exported JSON Schema for categories/questions                                    |
| `content/`                | Structured trivia catalog (`categories.json`, `questions/<categoryId>.json`, `media/` manifest, `rejected-ideas.md`) |
| `e2e/`                    | Playwright end-to-end, RTL, responsive viewport, and accessibility suites                                            |

## Golden Rules

1. **Read before acting.** Before editing any area, read its matching rule or skill in the _Where to Look_ table below.
2. **Arabic RTL first.** Every UI surface renders with `<html lang="ar" dir="rtl">`, Tailwind logical utilities only (`ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`/`text-start`), Western digits `0–9` (`Intl.NumberFormat('ar-LY', { numberingSystem: 'latn' })`), and Libyan-dialect UI copy from `src/lib/i18n/ar.ts`.
3. **Keep the engine pure.** `packages/game-engine` must have zero React, DOM, timer, or network imports so the exact same reducer runs client-side in Phase 1 and server-authoritatively inside Durable Objects in Phase 2.
4. **Zero hallucinated trivia.** Never invent facts from memory. Every question requires at least 2 independent reliable sources following the `trivia-content` skill.
5. **Human publishing gate.** Agent-generated or imported questions are always `pending_review`. Only an authenticated `owner` can set status to `approved` (publish).
6. **Strict TypeScript.** `strict`, `noUncheckedIndexedAccess`, and `exactOptionalPropertyTypes` are required. No `any`; no non-null `!` assertions without an explanatory comment.
7. **Tests first for core logic.** Follow TDD for `packages/game-engine` (≥95% branch coverage) and write Playwright coverage for critical game and admin flows.
8. **No secrets in the repo.** Keep secrets in `.dev.vars` (gitignored) and Wrangler secrets. Commit only `.dev.vars.example`. Never log passwords, tokens, or keys.
9. **Small, focused commits.** Use Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
10. **Verify before claiming done.** Run `pnpm lint && pnpm typecheck && pnpm test` (plus relevant E2E/content checks) before reporting completion.
11. **Do not drift silently.** Never swap the tech stack, change canonical game rules, or alter database binding architecture without asking or handing back to the Lead Orchestrator (**Gemini 4 Neon**).
12. **Phase-gate reviews.** The Lead Orchestrator (**Gemini 4 Neon**) reviews every phase exit gate and every Codex PR/branch before merging to `main`.

## Where to Look

| Task / Area                                                          | Required Reading                                                                                     |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Code structure, TS, Drizzle/D1/R2, local dev, deps                   | [`.agents/rules/architecture-and-code-quality.md`](./.agents/rules/architecture-and-code-quality.md) |
| Game mechanics, turns, lifelines, timers, tie-breaker, state machine | [`.agents/rules/game-rules.md`](./.agents/rules/game-rules.md)                                       |
| Unit/component/E2E tests, RTL & a11y checks, Definition of Done      | [`.agents/rules/testing-and-qa.md`](./.agents/rules/testing-and-qa.md)                               |
| Admin auth, sessions, CSRF, uploads, headers, audit log              | [`.agents/rules/security-and-admin.md`](./.agents/rules/security-and-admin.md)                       |
| UI, colors, fonts, motifs, layout (phone → TV), motion, SFX, art     | [`.agents/skills/rtl-design-system/SKILL.md`](./.agents/skills/rtl-design-system/SKILL.md)           |
| Authoring, verifying, calibrating, or importing trivia content       | [`.agents/skills/trivia-content/SKILL.md`](./.agents/skills/trivia-content/SKILL.md)                 |

## Common Commands

| Command                 | Purpose                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`              | Local Next.js dev server with `initOpenNextCloudflareForDev()` (local D1/R2 via Miniflare) |
| `pnpm preview`          | Build and run in the local Cloudflare Workers runtime (requires WSL/Linux on Windows)      |
| `pnpm lint`             | ESLint across all workspaces (including RTL physical-class & engine-purity checks)         |
| `pnpm format`           | Format repository files with Prettier (`prettier-plugin-tailwindcss`)                      |
| `pnpm typecheck`        | TypeScript `--noEmit` across all workspaces                                                |
| `pnpm test`             | Vitest unit tests across all workspaces                                                    |
| `pnpm test:e2e`         | Playwright E2E, RTL, and axe smoke tests                                                   |
| `pnpm cf-typegen`       | Regenerate `apps/web/cloudflare-env.d.ts` from `wrangler.jsonc`                            |
| `pnpm db:migrate:local` | Apply Drizzle D1 migrations to local Miniflare DB                                          |
| `pnpm db:seed:local`    | Seed local D1 with validated content from `content/` _(P4)_                                |
| `pnpm content:validate` | Validate trivia JSON schema, unique IDs, distinct source domains, tier counts _(P4)_       |
| `pnpm content:seed`     | Sync/import validated content into the configured D1 environment _(P4)_                    |
| `pnpm deploy`           | Build via OpenNext and deploy `apps/web` to Cloudflare Workers                             |
