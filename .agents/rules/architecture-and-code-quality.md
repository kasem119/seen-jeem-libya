---
trigger: model_decision
description: Architecture, folder structure, TypeScript and code-quality standards. Read before writing, refactoring or reviewing any code.
---

# Architecture & Code Quality Rules

## Monorepo Layout

```text
seen-jeem-libya/
├── apps/
│   ├── web/                          # Next.js (App Router) on Cloudflare Workers (OpenNext)
│   │   ├── public/
│   │   │   ├── brand/                # Swappable logo, icons, OG image
│   │   │   ├── patterns/             # Low-opacity Ghadames SVG patterns & Tripoli arch frames
│   │   │   └── sfx/                  # Short SFX (.webm/.opus + .mp3) + LICENSES.md
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (game)/           # Home, setup, draft, play, results, settings
│   │       │   ├── admin/            # Protected Admin Dashboard (server-rendered lists/forms)
│   │       │   └── api/              # Route handlers (public read + /api/admin/*)
│   │       ├── components/
│   │       │   ├── ui/               # Design-system primitives (Button, Card, Modal, TimerRing)
│   │       │   ├── game/             # Board, CategoryCard, QuestionView, AwardSheet, Scoreboard
│   │       │   └── admin/            # ReviewQueue, QuestionForm, MediaUploader, AuditTable
│   │       ├── features/             # Vertical feature helpers/hooks (match, draft, review)
│   │       ├── config/
│   │       │   └── brand.ts          # Single source of truth for working title, logo, colors
│   │       ├── lib/
│   │       │   ├── db/               # Drizzle schema, migrations/, repositories/
│   │       │   ├── auth/             # Web Crypto PBKDF2, jose JWT, CSRF, rate-limit helpers
│   │       │   ├── audio/            # Preloadable SFX manager with mute persistence
│   │       │   └── i18n/
│   │       │       └── ar.ts         # All Arabic/Libyan-dialect UI copy (no inline UI strings)
│   │       └── stores/               # Zustand stores wrapping game-engine + localStorage persist
│   └── realtime/                     # Phase 2 Durable Objects worker (isolated from OpenNext)
├── packages/
│   ├── game-engine/                  # Pure TS state machine, reducer, selectors, undo stack
│   └── content-schema/               # Zod schemas, inferred types, JSON Schema export
├── content/                          # categories.json, questions/<categoryId>.json, media/
├── e2e/                              # Playwright specs, RTL snapshots, axe checks
├── .agents/                          # Workspace rules & skills
└── IMPLEMENTATION_PLAN.md
```

## Dependency Direction

- **Allowed:** `apps/web` UI → `stores` / `features` → `packages/game-engine` & `packages/content-schema`.
- **Forbidden:**
  - `packages/game-engine` must never import React, Next.js, DOM APIs, `setInterval`, `Date.now` (pass timestamps/seeds in actions), or network clients.
  - Database queries belong exclusively inside `apps/web/src/lib/db/repositories/`. Components and route handlers must never construct raw SQL/Drizzle queries directly.
  - All API route handlers validate request bodies, query params, and route params with Zod before calling repositories.
- **Brand isolation:** Never hard-code "سين جيم ليبيا" or logo paths inside components. Read from `apps/web/src/config/brand.ts` and `/public/brand/*`.

## Server vs. Client Components

- Default to **Server Components** for static shells, Admin Dashboard lists, and initial catalog fetching.
- Mark interactive surfaces (`Board`, `QuestionView`, `TimerRing`, `Scoreboard`, audio controls, `QuestionForm`) with `'use client'`.
- Keep client bundles lean — do not import Drizzle, `jose`, or server-only modules into client files.

## TypeScript Standards

- Compiler flags required across all packages: `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`.
- Never use `any`; prefer `unknown` narrowed via Zod or type guards.
- Avoid non-null assertions (`!`) unless justified by a brief inline comment explaining the invariant.
- Model phases, actions, lifelines, and outcomes as **discriminated unions**.
- Handle every union in `switch` statements with an exhaustive `assertNever(x)` helper.

## Naming, Sizing & Clean Code

- Files: `kebab-case.ts` / `kebab-case.tsx`. React components & types: `PascalCase`. Functions/vars: `camelCase`. Constants: `SCREAMING_SNAKE_CASE`.
- Keep functions small and single-purpose. Extract repeated view logic into focused hooks or helpers.
- No magic numbers — centralize defaults (`answerSeconds: 60`, `stealSeconds: 15`, `callFriendBonusSeconds: 30`, tier points `200`/`400`/`600`) in shared constants.
- **Errors:** Use typed `Result<T, E>` returns for domain/engine/repository errors; never silently swallow exceptions. Return consistent JSON error shapes from API routes without leaking stack traces.
- **Logging:** Structured logs with contextual IDs (e.g., `matchId`, `questionId`, `adminUserId`). Never log passwords, session cookies, JWTs, or secret env values.

## Localization & Formatting

- Put **every** user-visible UI string in `apps/web/src/lib/i18n/ar.ts` (warm Libyan-dialect copy for buttons, prompts, celebrations, and errors). Do not hard-code Arabic or English UI labels inside JSX.
- Format numbers, scores, and countdown timers in Western digits (`0–9`) using `Intl.NumberFormat('ar-LY', { numberingSystem: 'latn' })`.

## Cloudflare Runtime Rules

- Access D1, R2, and env vars exclusively via `getCloudflareContext()` from `@opennextjs/cloudflare`.
- Do **not** use Node-only runtime APIs (`fs`, `path`, native `bcrypt`, `better-sqlite3`) inside `apps/web` runtime code. Use **Web Crypto** for hashing and randomness.
- **D1 Migrations:** Generate and apply migrations only via `drizzle-kit`. Never edit an already-applied migration file; create a new migration instead.
- **R2 Keys:** Store uploaded media under `media/<categoryId>/<questionId>/<random-id>.<ext>`.
- **Phase 2 Realtime Isolation:** Durable Object classes live in `apps/realtime`, not inside the OpenNext web worker.

## Monetization-Ready Schema Notes

Phase 1 does not implement payments, but the database schema reserves clean extension points:

- `packs` table (`id`, `name`, `is_free`, `price_minor`, `currency`, `status`)
- `categories.pack_id` nullable/defaulting to the free launch pack
- `sponsors` table reserved for future local sponsorships

## Local Development Workflow

No Cloudflare account is required for daily development:

- Copy `.dev.vars.example` to `.dev.vars` (gitignored) with local-only secrets.
- `pnpm dev` runs `next dev` wired with `initOpenNextCloudflareForDev()` so local D1 and R2 work via Miniflare.
- `pnpm db:migrate:local` applies Drizzle migrations locally.
- `pnpm db:seed:local` seeds validated trivia data from `content/`.
- `pnpm preview` builds via OpenNext and runs the real local Workers runtime.

## Tooling & Dependency Policy

- **Lint & Format:** ESLint (Next.js + `typescript-eslint` strict rules) and Prettier with `prettier-plugin-tailwindcss`.
- **Dependencies:** Justify every new runtime package before adding it (bundle size, Workers compatibility, maintenance). Prefer small, established libraries already approved for this repo: `zod`, `zustand`, `drizzle-orm`, `jose`, `motion`, `clsx`.
