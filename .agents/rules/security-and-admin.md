---
trigger: model_decision
description: Security, admin auth, secrets and data rules. Read before touching auth, admin, API routes, uploads or env.
---

# Security & Admin Rules

## Admin Authentication & Sessions

- **Tables:** `admin_users` (`id`, `email`, `password_hash`, `role`, `created_at`, `last_login_at`) and `admin_audit_log`.
- **Roles:**
  - `owner` — full CRUD, user management, and **sole role allowed to publish (`approved`)** or retire questions.
  - `editor` — can create/edit `draft` and `pending_review` questions and upload media; cannot approve/publish.
- **Password hashing:** Web Crypto **PBKDF2-SHA256** with random per-user 16-byte salt and **100,000 iterations** (chosen intentionally to stay comfortably within Cloudflare Workers CPU time limits while remaining strong; revisit if Workers CPU limits allow raising to 310k+). Never store plaintext passwords or use native Node `bcrypt`.
- **Sessions:** Signed JWT via `jose` (`HS256` with a high-entropy secret from env) stored in a cookie with:
  - `HttpOnly`, `Secure` (enabled outside local HTTP dev), `SameSite=Strict`, `Path=/`
  - **8-hour** expiration (`exp`)
- **Defense in depth:**
  - Guard all `/admin` pages and `/api/admin/*` routes in **both** Next.js middleware **and** inside each route handler/server action (re-verifying signature, expiry, and `role`).
  - Rate-limit login attempts (per IP + email) and return generic error messages (`invalid credentials`) to avoid user enumeration.
  - **CSRF protection:** `SameSite=Strict` cookie **plus** strict `Origin` header check on every mutating `/api/admin/*` request (`POST`, `PUT`, `PATCH`, `DELETE`).
  - Optional production layer: place **Cloudflare Access** in front of `/admin` as extra perimeter protection.

## Secrets & Environment Variables

- Never commit secrets, API keys, or JWT signing keys to Git.
- Commit only `.dev.vars.example` with placeholder keys. Keep real local secrets in `.dev.vars` (gitignored) and production/staging secrets in Wrangler secrets (`wrangler secret put`).
- Never log secrets, cookies, `Authorization` headers, or password hashes.

## Input Validation & Database Safety

- Validate **every** API request body, query param, and path param with **Zod** schemas from `packages/content-schema` or route-local schemas.
- Use Drizzle parameterized queries exclusively — never concatenate untrusted strings into SQL.
- Enforce foreign keys and status transition rules server-side (e.g., reject non-`owner` attempting `status = 'approved'`).

## Media Uploads (R2)

- Allowlist image MIME types only: `image/webp`, `image/jpeg`, `image/png`, `image/avif`.
- Enforce a **2 MB** maximum file size.
- Re-check the MIME type/magic bytes server-side — never trust the client-supplied filename or `Content-Type` header alone.
- Store under randomized R2 keys: `media/<categoryId>/<questionId>/<random-uuid>.<ext>`.
- Serve images with safe headers (`X-Content-Type-Options: nosniff`, immutable cache headers for versioned keys).

## Public API & Answer Exposure

- Public read endpoints return **only** `status = 'approved'` questions and categories that meet minimum pool requirements.
- **Phase 1 (Local shared-screen party mode):** The match payload loaded onto the host's device includes answers so instant local reveal works offline and without round-trips. This is acceptable because the host controls the screen.
- **Phase 2 (Online multiplayer):** The server-authoritative Durable Object **must never** send correct answers to player clients before the `reveal` phase.

## HTTP Security Headers

Apply across `apps/web` (via middleware or Next.js headers):

- `Content-Security-Policy` restricting scripts, styles, fonts, images, and connections to explicit origins (R2 media, Google Fonts if not self-hosted).
- `X-Frame-Options: DENY` and `frame-ancestors 'none'` on `/admin` routes.
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` denying unused browser APIs (camera, geolocation, etc.).

## Admin Audit Log

Every mutating admin action (create/edit/delete category or question, status transitions `approve`/`reject`/`retire`, media upload/delete, JSON import) **must** append an immutable record to `admin_audit_log`:

- `id`, `admin_user_id`, `action`, `entity_type`, `entity_id`, `diff_summary` (sanitized, no secrets), `created_at`.
