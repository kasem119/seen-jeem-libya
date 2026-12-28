# سين جيم ليبيا (Seen Jeem Libya)

A modern, Arabic RTL, party-style team trivia board game inspired by _Seen Jeem_, built as a responsive Web App / PWA (Smart TV, tablet, laptop, and mobile) with Next.js, TypeScript, Tailwind CSS v4, and Cloudflare (Workers, D1, R2, and Durable Objects for Phase 2 online multiplayer).

**Status:** P0 (Foundation) complete — awaiting owner checkpoint before P1.

## Run Locally

1. Install **Node 24** and enable pnpm (`corepack enable pnpm`, or `npm install -g pnpm@latest` if permissions block Corepack on Windows).
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Copy the local env template:
   ```powershell
   copy apps\web\.dev.vars.example apps\web\.dev.vars
   ```
4. Apply local D1 migrations (Miniflare):
   ```bash
   pnpm db:migrate:local
   ```
5. Start the dev server:
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
6. Run checks:
   ```bash
   pnpm lint
   pnpm format:check
   pnpm typecheck
   pnpm test
   pnpm test:e2e
   ```

> **Windows note:** `pnpm preview` and `pnpm deploy` use `@opennextjs/cloudflare` build, which officially recommends WSL/Linux. Local `pnpm dev` runs D1 and R2 via Miniflare natively on Windows, and GitHub Actions CI verifies the OpenNext Worker build on Linux.

## Key Documents

- [`AGENTS.md`](./AGENTS.md) — project rules, monorepo map, and links to all engineering, game-rule, security, design, and content standards.
- [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) — system architecture, database schema, phased roadmap, task-to-model assignment matrix, and risks.
