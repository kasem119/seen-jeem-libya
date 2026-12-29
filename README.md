# سين جيم ليبيا — Seen Jeem Libya (`v1.0.0-mvp`)

لعبة أسئلة ثقافية ليبية جماعية باللغة العربية (RTL)، مصممة للشاشة المشتركة والتلفاز والأجهزة اللوحية والهواتف، مع لوحة تحكم إدارية محمية ومكتبة أسئلة موثّقة (10 فئات × 18 سؤالاً = 180 سؤالاً).

An Arabic RTL party-style team trivia board game built with Next.js (App Router), TypeScript, Tailwind CSS v4, pure TypeScript game engine (`@sjl/game-engine`), Drizzle ORM + Cloudflare D1/R2, and OpenNext for Cloudflare Workers.

---

## التشغيل السريع محلياً / Quick Start (Local)

**المتطلبات / Requirements:** Node.js `>= 22`, `pnpm`

```bash
# 1. تثبيت التبعيات / Install dependencies
pnpm install

# 2. إعداد المتغيرات المحلية (غير متتبّع في Git) / Create local env file
cp apps/web/.dev.vars.example apps/web/.dev.vars
# (في Windows PowerShell: Copy-Item apps\web\.dev.vars.example apps\web\.dev.vars)

# 3. تطبيق الترحيلات وبذر قاعدة D1 المحلية + صور الفئات الـ 10 في R2
pnpm db:seed:local

# 4. تشغيل التطبيق محلياً / Start dev server
pnpm dev
```

- **اللعبة / Play:** `http://localhost:3000/setup`
- **لوحة الإدارة / Admin Dashboard:** `http://localhost:3000/admin/login` (استخدم بيانات `SEED_ADMIN_EMAIL` و `SEED_ADMIN_PASSWORD` من `apps/web/.dev.vars`)
- **فحص صحة الخادم / Health Check:** `http://localhost:3000/api/health`

---

## أوامر الجودة والتحقق / Verification Commands

| Command                        | Purpose                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| `pnpm typecheck`               | TypeScript `--noEmit` across all workspaces                                               |
| `pnpm lint`                    | ESLint across all workspaces (incl. RTL physical-class & engine-purity checks)            |
| `pnpm test`                    | Vitest unit & API tests across all workspaces                                             |
| `pnpm content:validate`        | Validate all 10 trivia JSON files (schema, unique IDs, ≥2 distinct domains, tier balance) |
| `pnpm --filter @sjl/web build` | Next.js production build check                                                            |

---

## النشر على Cloudflare / Production Deployment

راجع الدليل الكامل خطوة بخطوة: **[`docs/DEPLOY_CLOUDFLARE.md`](./docs/DEPLOY_CLOUDFLARE.md)**

---

## هيكل المشروع / Monorepo Structure

- `apps/web` — Next.js App Router (Game UI, Admin Dashboard, API Routes, Brand Config)
- `packages/shared` — Stable TypeScript domain contracts & API response shapes
- `packages/game-engine` — Pure framework-free TypeScript reducer & state machine
- `packages/db` — Drizzle ORM schema, migrations, repositories & seed helpers
- `packages/content-schema` — Zod schemas & trivia batch validator
- `content/` — 10 verified Libyan trivia categories (`180` questions) & category cover artworks
- `apps/realtime` — Reserved for Phase 2 online multiplayer (Cloudflare Durable Objects)
