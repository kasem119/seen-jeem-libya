# Seen Jeem Libya — Implementation Plan

> **Status:** P0 Foundation synced on `main` — ready for parallel kickoff (**Gemini 4** on `gemini/*` + **GPT-6.3 Astra / Codex** on `codex/*`).

## 1. Overview & Scope

**سين جيم ليبيا** (working title, easily swappable via `apps/web/src/config/brand.ts`) is an Arabic RTL, responsive Web App / PWA inspired by _Seen Jeem_.

- **Phase 1 (MVP):**
  - Local shared-screen / Smart TV party mode (1 host device/screen, no player login).
  - Full classic rules: 2 teams, alternating 6-category draft (`A, B, A, B, A, B`), 6×6 board (`200/400/600`), 3 lifelines (**دبّلها**, **اتصل بصاحبك**, **جاوب إجابتين**), 60s + 15s steal window, undo, tie-breaker sudden death, SFX with mute toggle.
  - Protected Admin Dashboard (`owner` & `editor` roles) for categories, questions, media uploads, review/approval queue, JSON import/export, and audit log.
  - 10 launch categories (≥18 verified questions each, target 24) stored in `content/` and seeded into D1.
- **Phase 2 (Post-MVP):**
  - Online multiplayer rooms & phones acting as buzzers/controllers (`apps/realtime` Durable Objects worker, server-authoritative engine hiding answers until reveal).
  - Natural Libyan-dialect host voice (evaluated once TTS quality meets bar).
  - Monetization packs/credits and local sponsorship slots.

## 2. System Architecture

```mermaid
flowchart TD
    Host["Host Browser / Smart TV (PWA)"] -->|HTTPS| Web["apps/web (Next.js App Router on Cloudflare Workers via OpenNext)"]
    Admin["Owner / Editor Browser"] -->|HTTPS + HttpOnly JWT| Web
    Web --> DB["packages/db (Drizzle ORM + D1)"]
    DB --> D1["Cloudflare D1 (SQLite)"]
    Web --> R2["Cloudflare R2 (Question & Category Media)"]
    Host -.->|Phase 1 Local State| Engine["packages/game-engine (Pure TS Reducer)"]
    Web -.->|Stable TS Contracts| Shared["packages/shared (Domain Types & API Shapes)"]
    Web -.->|Zod Validation| Schema["packages/content-schema (Zod)"]

    subgraph Phase2 ["Phase 2 — Online Multiplayer"]
        Phones["Players' Phones (Buzzers & Controllers)"] -->|WebSocket| RT["apps/realtime (Durable Object per Room)"]
        RT --> Engine
        RT --> DB
    end
```

## 3. Data Model

```mermaid
erDiagram
    packs ||--o{ categories : contains
    categories ||--o{ questions : has
    questions ||--|{ question_sources : verified_by
    questions ||--o| media : attaches
    categories ||--o| media : cover_art
    admin_users ||--o{ admin_audit_log : performs
    admin_users ||--o{ questions : reviews

    packs {
        text id PK
        text name_ar
        integer is_free
        integer price_minor
        text currency
        text status
    }
    categories {
        text id PK
        text pack_id FK
        text name_ar
        text description_ar
        text cover_media_id FK
        integer sort_order
        integer is_active
    }
    questions {
        text id PK
        text category_id FK
        integer tier
        text type
        text prompt_text
        text media_id FK
        text answer_text
        text acceptable_json
        text explanation
        text options_json
        text language
        text difficulty_rationale
        text tags_json
        integer time_sensitive
        text as_of
        text status
        text verified_by
        text verified_at
        text created_by
        text reviewed_by FK
        text created_at
    }
    question_sources {
        text id PK
        text question_id FK
        text url
        text domain
        text title
        text publisher
        text accessed_at
        text quote
    }
    media {
        text id PK
        text r2_key
        text mime_type
        integer byte_size
        text alt_ar
        text credit
        text license
        text created_at
    }
    admin_users {
        text id PK
        text email
        text password_hash
        text role
        text created_at
        text last_login_at
    }
    admin_audit_log {
        text id PK
        text admin_user_id FK
        text action
        text entity_type
        text entity_id
        text diff_summary
        text created_at
    }
```

> **Note:** `packs` (with `is_free`, `price_minor` placeholder) and `sponsors` (reserved table) keep the database ready for future paid packs/sponsorships without adding Phase 1 billing complexity. Sessions are stateless signed JWTs (`jose`) in `HttpOnly; Secure; SameSite=Strict` cookies (no server sessions table required in Phase 1).

## 4. Phased Roadmap & Exit Gates

| Phase                                            | Deliverables                                                                                                                                                                                                                                                                                                                                                                                           | Exit Criteria / Gate                                                                                                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P0 — Foundation**                              | `git init`, `pnpm` monorepo (`apps/web`, `apps/realtime` placeholder, `packages/shared`, `packages/game-engine`, `packages/db`, `packages/content-schema`, `content/`, `e2e/`), Next.js + OpenNext + `wrangler` config, Tailwind v4, ESLint (incl. physical-class RTL ban) + Prettier, Vitest, Playwright, GitHub Actions CI, `.dev.vars.example`, stable shared TS contracts, Codex P2 task spec. | `pnpm dev` serves an RTL hello page with local D1/R2 bindings via Miniflare; `pnpm lint && pnpm typecheck && pnpm test` green; `main` pushed to GitHub. _(User checkpoint)_ |
| **P1 — Game Engine (TDD)**                       | Pure TS reducer, state machine, discriminated unions, undo snapshots, tie-breaker logic, pool selector avoiding `playedQuestionIds`, `packages/content-schema` Zod + JSON Schema export.                                                                                                                                                                                                               | Every rule and edge case in `game-rules.md` passes; **≥95% branch coverage**; zero React/DOM imports.                                                                |
| **P2 — Design System & Game UI (Codex)**         | Libyan RTL Design System (`Reem Kufi` + `IBM Plex Sans Arabic`), Ghadames SVG patterns & Tripoli arch frame, Home, Team Setup, Category Draft, 6×6 Game Board, Question/Reveal Modal, TimerRing, LifelineBar, Steal Overlay, AwardSheet, Scoreboard, Results + confetti, Settings, SFX wiring — built against `packages/shared` contracts.                                                             | Full UI playable with contract/mock data; reviewed across all 5 viewports (`390×844` → `1920×1080`); contrast, RTL, and focus rings verified.                        |
| **P3 — Engine + UI Integration & Local QA**      | Connect `packages/game-engine` reducer & Zustand `localStorage` persistence to Codex UI screens; verify full local match flow end-to-end.                                                                                                                                                                                                                                                              | Full match, lifelines, undo, refresh-persistence, and tie-breaker Playwright E2E green across 5 viewports; axe 0 serious/critical. _(User playable demo checkpoint)_ |
| **P4 — Data Layer & API**                        | Drizzle schema (`packages/db`) + initial migration, repositories, `pnpm content:validate`, `pnpm content:seed` / `db:seed:local`, public API (approved-only + ≥6 pool filter), R2 media route with safe headers.                                                                                                                                                                                      | Local game loads categories, questions, and media directly from local D1/R2.                                                                                         |
| **P5 — Admin Dashboard & Auth**                  | Backend: PBKDF2-SHA256 + `jose` JWT auth, CSRF + rate limit, RBAC (`owner`/`editor`), `/api/admin/*`, `admin_audit_log` (Gemini 4 Neon). Frontend: Admin UI (`apps/web/src/app/admin/**`, review queue, editor forms, uploader, audit table) (GPT-6.3 Astra).                                                                                                                                            | Security audit sign-off; Admin E2E green (incl. `editor` blocked from publishing).                                                                                   |
| **P6 — Content Production** _(parallel from P1)_ | 10 categories × ≥18 (target 24) questions drafted by Gemini 4 Helium swarm + independently cross-verified by Gemini 4 Carbon (≥2 distinct domains) + `content:validate` green; category cover art (512 & 1024 WebP).                                                                                                                                                                                   | **≥6 categories fully owner-approved** to unblock launch; remaining batches follow as owner approves. _(User batch review checkpoints)_                              |
| **P7 — Hardening & PWA**                         | PWA manifest + icons, offline shell SW, Lighthouse optimization, TV safe-area polish, staging deploy to Cloudflare Workers + D1/R2.                                                                                                                                                                                                                                                                    | Mobile Lighthouse Perf ≥90, A11y ≥95, Best Practices ≥95; installable PWA; staging smoke tests pass.                                                                 |
| **P8 — Launch**                                  | Production deploy, custom domain, privacy-friendly Cloudflare Web Analytics, feedback channel.                                                                                                                                                                                                                                                                                                         | Production smoke tests green, monitoring active, backup/export runbook verified. _(User launch sign-off)_                                                            |

### Phase 2 Outline (Post-MVP)

- **`apps/realtime`:** Cloudflare Durable Object per room using WebSocket Hibernation API; short room codes; phones join as buzzers/controllers.
- **Server-authoritative engine:** Reuse `packages/game-engine` inside the DO; hide correct answers until `reveal`.
- **Host Voice:** Evaluate ElevenLabs / Gemini TTS for natural Libyan dialect quality before enabling.
- **Monetization:** Activate `packs`/credits and `sponsors` tables.

## 5. Task-to-Model Assignment Matrix (Gemini 4 + GPT-6.3 Astra Only)

_Lead Orchestrator, Architect & Final Reviewer across all gates: **Gemini 4 Neon** (Antigravity)._

| Module                             | Lead Agent / Model                              | Branch Pattern            | Supporting Roles / Tools                             | Runs in Parallel With        | Reviewer / Gate                     |
| ---------------------------------- | ----------------------------------------------- | ------------------------- | ---------------------------------------------------- | ---------------------------- | ----------------------------------- |
| P0 Foundation & Shared Contracts   | **Gemini 4 Neon** (Antigravity)                 | `main` (init) / `gemini/*`| `cloudflare`, `workers-best-practices`               | —                            | Gemini 4 Neon + Owner checkpoint    |
| Game Engine & Content Schema       | **Gemini 4 Neon** (Antigravity)                 | `gemini/p1-game-engine`   | **Gemini 4 Carbon** (≥95% Vitest branch coverage)    | P2 UI (Codex), P6 Content    | Gemini 4 Neon + Gemini 4 Carbon     |
| Design System & Interactive Game UI| **GPT-6.3 Astra** (OpenAI Codex)                | `codex/p2-ui-and-board`   | `rtl-design-system`, `packages/shared` contracts     | P1 Engine, P4 Data, P6       | Gemini 4 Neon + Playwright RTL QA   |
| SFX & Audio Wiring                 | **GPT-6.3 Astra** (OpenAI Codex)                | `codex/p2-ui-and-board`   | `rtl-design-system`, `apps/web/public/sfx/**`        | P1 Engine, P4 Data           | Gemini 4 Neon                       |
| D1 Schema, Drizzle, Migrations, API| **Gemini 4 Neon** (Antigravity)                 | `gemini/p4-data-api`      | **Gemini 4 Carbon** (API integration tests)          | P2/P3 UI (Codex), P6 Content | Gemini 4 Neon + Gemini 4 Carbon     |
| Admin Auth/RBAC & API              | **Gemini 4 Neon** (Antigravity)                 | `gemini/p5-admin-backend` | **Gemini 4 Carbon** (security & RBAC tests)          | P5 Admin UI (Codex)          | Gemini 4 Neon                       |
| Admin Dashboard UI                 | **GPT-6.3 Astra** (OpenAI Codex)                | `codex/p5-admin-ui`       | `apps/web/src/app/admin/**`, `packages/shared`       | P5 Admin Backend             | Gemini 4 Neon + Playwright QA       |
| Content Drafting (×10 categories)  | **Gemini 4 Helium** (Antigravity Swarm)         | `gemini/p6-content-*`     | `run-workflow`, `trivia-content`, `search_web`       | P1–P5 (all code phases)      | Gemini 4 Carbon (2-source verify)   |
| Content Fact-Verification          | **Gemini 4 Carbon** (Antigravity)               | `gemini/p6-content-*`     | `trivia-content`, `search_web` (≥2 distinct domains) | P1–P5                        | Owner (Admin approval gate)         |
| Category Cover Art                 | **Gemini 4 Neon** / `image-generator`           | `gemini/p6-cover-art`     | `rtl-design-system`, `canva`                         | P1–P5                        | Gemini 4 Neon + Owner               |
| E2E, RTL & Live Browser QA         | **Gemini 4 Neon** + **Gemini 4 Carbon**         | `gemini/p3-e2e-qa`        | Playwright + axe across 5 viewports                  | P6 Content                   | Gemini 4 Neon                       |
| Performance, PWA & Cloudflare Deploy| **Gemini 4 Neon** (Antigravity)                | `gemini/p7-pwa-deploy`    | `web-perf`, `workers-best-practices`, `cloudflare`   | P6 final approvals           | Gemini 4 Neon + Owner sign-off      |

## 6. Parallelization Timeline

```mermaid
flowchart LR
    P0["P0 Foundation + Shared Contracts (Gemini 4 Neon)"] --> P1["P1 Game Engine TDD (Gemini 4 Neon + Carbon)"]
    P0 --> P2["P2 Design System & Game UI (GPT-6.3 Astra / Codex)"]
    P0 --> P4["P4 Data Layer & API (Gemini 4 Neon + Carbon)"]
    P0 --> P6["P6 Content Swarm (Gemini 4 Helium + Carbon)"]

    P1 --> P3["P3 Engine + UI Integration & Live QA (Gemini 4 Neon)"]
    P2 --> P3
    P4 --> P5["P5 Admin Auth (Neon) + Admin UI (Codex)"]

    P3 --> P7["P7 Hardening, PWA & Staging (Gemini 4 Neon)"]
    P5 --> P7
    P6 -->|"≥6 approved"| P7
    P7 --> P8["P8 Production Launch"]
```

## 7. GitHub Parallel Orchestration Protocol

### Strict File Ownership Boundaries

- **Antigravity (`gemini/*`):** `packages/game-engine/**`, `packages/shared/**`, `packages/db/**`, `packages/content-schema/**`, `apps/web/src/app/api/**`, `apps/web/src/server/**`, `content/**`, `e2e/**`, `.agents/**`, and root workspace/Cloudflare configs.
- **Codex (`codex/*`):** `apps/web/src/components/**`, `apps/web/src/app/(game)/**`, `apps/web/src/app/admin/**`, `apps/web/src/styles/**`, `apps/web/src/hooks/**`, and `apps/web/public/sfx/**`.

### Task Spec & Branch Handoff Protocol

1. **Gemini 4 Neon** writes a self-contained spec in `.agents/tasks/codex-<phase>-<slug>.md` with exact contracts from `packages/shared`, acceptance criteria, and allowed file paths.
2. **GPT-6.3 Astra (Codex)** branches from `origin/main` as `codex/<phase-task>`, implements strictly within Codex-owned paths, runs `pnpm typecheck` and relevant tests, commits, and pushes to `origin`.
3. **Gemini 4 Neon** reviews the Codex branch against RTL, a11y, contract alignment, and Playwright checks, then merges into `main`.

### Phase Gate Review Checklist

- [ ] All acceptance criteria met with exact command output attached.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` green.
- [ ] Diff verified for strict file ownership boundaries, zero physical CSS, zero inline UI strings, and zero secrets.
- [ ] Architectural decisions recorded in docs / `ecc-memory`.

### Owner Review Checkpoints

1. **End of P0:** verify `main` is pushed to GitHub and ready for parallel kickoff.
2. **End of P3:** play a full local match on phone/tablet/TV viewports.
3. **P6 batches:** review and approve `pending_review` trivia batches in Admin (≥6 categories ready for launch).
4. **End of P7:** sign off on staging before P8 production deploy.

## 8. Risks & Mitigations

| Risk                                                 | Likelihood | Impact | Mitigation                                                                                                       |
| ---------------------------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------- |
| `@opennextjs/cloudflare` + Next.js version mismatch  | Medium     | High   | Pin verified compatible versions in P0; test `pnpm preview` before writing app code.                             |
| Parallel branch merge conflicts (Antigravity vs Codex)| Low       | Medium | Enforce strict directory ownership in `AGENTS.md` and lock stable contracts in `packages/shared`.                |
| Arabic fonts failing or shifting on older Smart TVs  | Medium     | Medium | Use `next/font/google` self-hosted font files, `display: swap`, fallback Arabic sans stack, test on `1920×1080`. |
| Factual errors / hallucinations in trivia            | High       | High   | Mandatory ≥2 distinct domains, Gemini 4 Carbon independent verification pass, owner approval gate.               |
| Image copyright issues (`landmarks-pictures`)        | Medium     | High   | Require documented license + credit (`CC0`/`CC-BY`/own) validated by script.                                     |
| Time-sensitive football / tech facts going stale     | Medium     | Low    | Prefer historical facts; flag mutable facts `timeSensitive: true` + `asOf`.                                      |
| Workers CPU limit with PBKDF2                        | Low        | Medium | Benchmark 100k iterations in local Workers runtime in P5; adjust only with security review.                      |
| Scope creep (building Phase 2 online/payments early) | Medium     | High   | Strictly defer `apps/realtime`, voice host, and billing until after P8 launch.                                   |

## 9. Open Items for Owner

- **Domain name** for production launch (and whether to enable Cloudflare Access on `/admin`).
- **Logo finalization:** proceed with Canva/AI drafts or commission a Libyan brand designer later (swap-ready via `src/config/brand.ts` + `/public/brand/*`).
- **SFX source budget:** free CC0 packs only, or small paid license pack for higher game-show polish.
- **Analytics:** confirm Cloudflare Web Analytics (cookie-free) or an alternative.
