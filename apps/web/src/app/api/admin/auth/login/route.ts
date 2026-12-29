import { z } from "zod";
import { findAdminUserByEmail, updateAdminLastLogin } from "@sjl/db";
import type { AdminSessionData } from "@sjl/shared";
import {
  checkLoginRateLimit,
  resetLoginRateLimit,
  verifyCsrfOrigin,
} from "@/server/auth/csrf";
import { verifyPassword } from "@/server/auth/password";
import {
  buildSessionCookieHeader,
  signAdminSession,
} from "@/server/auth/session";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("CSRF_FORBIDDEN", "Invalid request origin.", 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError("INVALID_CREDENTIALS", "Invalid credentials.", 401);
  }

  const ip =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for") ??
    "local";
  const rateKey = `${ip}:${parsed.data.email.trim().toLowerCase()}`;
  if (!checkLoginRateLimit(rateKey)) {
    return jsonError(
      "RATE_LIMITED",
      "Too many login attempts. Please try again later.",
      429,
    );
  }

  try {
    const { db, jwtSecret } = await getServerRuntime(request);
    const user = await findAdminUserByEmail(db, parsed.data.email);
    if (!user) {
      return jsonError("INVALID_CREDENTIALS", "Invalid credentials.", 401);
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return jsonError("INVALID_CREDENTIALS", "Invalid credentials.", 401);
    }

    resetLoginRateLimit(rateKey);
    const nowIso = new Date().toISOString();
    await updateAdminLastLogin(db, user.id, nowIso);

    const token = await signAdminSession(
      { sub: user.id, email: user.email, role: user.role },
      jwtSecret,
    );
    const cookieHeader = buildSessionCookieHeader(token, request.url);
    const data: AdminSessionData = {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        lastLoginAt: nowIso,
      },
    };
    return jsonOk(data, 200, { "Set-Cookie": cookieHeader });
  } catch {
    return jsonError("AUTH_FAILED", "Authentication service error.", 500);
  }
}
