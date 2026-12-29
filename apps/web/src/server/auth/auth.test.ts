import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";
import {
  ADMIN_SESSION_COOKIE,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  extractSessionToken,
  signAdminSession,
  verifyAdminSession,
} from "./session";
import {
  checkLoginRateLimit,
  resetLoginRateLimit,
  verifyCsrfOrigin,
} from "./csrf";
import { requireAdmin } from "./guard";

const TEST_SECRET = "test-secret-for-seen-jeem-libya-admin-jwt-32bytes";

describe("Admin Auth & RBAC", () => {
  it("hashes and verifies passwords with PBKDF2-SHA256 100k iterations", async () => {
    const hash = await hashPassword("LibyaTrivia#2026!");
    expect(hash.startsWith("pbkdf2_sha256$100000$")).toBe(true);
    expect(await verifyPassword("LibyaTrivia#2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
    expect(await verifyPassword("anything", "malformed-hash")).toBe(false);
  });

  it("signs, verifies, and extracts HS256 JWT sessions", async () => {
    const token = await signAdminSession(
      { sub: "usr-1", email: "owner@sjl.ly", role: "owner" },
      TEST_SECRET,
    );
    const claims = await verifyAdminSession(token, TEST_SECRET);
    expect(claims).toEqual({
      sub: "usr-1",
      email: "owner@sjl.ly",
      role: "owner",
    });

    expect(
      await verifyAdminSession(token, "wrong-secret-key-000000"),
    ).toBeNull();

    const cookie = buildSessionCookieHeader(
      token,
      "https://seenjeem.ly/api/admin/auth/login",
    );
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Secure");

    const req = new Request("https://seenjeem.ly/api/admin/auth/me", {
      headers: {
        cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
      },
    });
    expect(extractSessionToken(req)).toBe(token);

    const cleared = buildClearSessionCookieHeader(
      "http://localhost:3000/api/admin/auth/logout",
    );
    expect(cleared).toContain("Max-Age=0");
    expect(cleared).not.toContain("Secure");
  });

  it("enforces strict Origin CSRF protection and RBAC owner-only publishing", async () => {
    const editorToken = await signAdminSession(
      { sub: "usr-2", email: "editor@sjl.ly", role: "editor" },
      TEST_SECRET,
    );

    // Mutating request without Origin -> 403 CSRF
    const noOriginReq = new Request("https://seenjeem.ly/api/admin/questions", {
      method: "POST",
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${editorToken}` },
    });
    expect(verifyCsrfOrigin(noOriginReq)).toBe(false);
    const csrfGuard = await requireAdmin(noOriginReq, TEST_SECRET, [
      "owner",
      "editor",
    ]);
    expect(csrfGuard.ok).toBe(false);
    if (!csrfGuard.ok) {
      expect(csrfGuard.response.status).toBe(403);
    }

    // Valid Origin but editor requesting owner-only action -> 403 FORBIDDEN
    const ownerOnlyReq = new Request(
      "https://seenjeem.ly/api/admin/questions/q-1/status",
      {
        method: "PATCH",
        headers: {
          origin: "https://seenjeem.ly",
          cookie: `${ADMIN_SESSION_COOKIE}=${editorToken}`,
        },
      },
    );
    const rbacGuard = await requireAdmin(ownerOnlyReq, TEST_SECRET, ["owner"]);
    expect(rbacGuard.ok).toBe(false);
    if (!rbacGuard.ok) {
      expect(rbacGuard.response.status).toBe(403);
    }

    // Valid Origin and allowed role -> ok
    const allowedGuard = await requireAdmin(ownerOnlyReq, TEST_SECRET, [
      "owner",
      "editor",
    ]);
    expect(allowedGuard.ok).toBe(true);
  });

  it("rate-limits excessive login attempts", () => {
    const key = "127.0.0.1:owner@sjl.ly";
    resetLoginRateLimit(key);
    for (let i = 0; i < 10; i += 1) {
      expect(checkLoginRateLimit(key, 1000)).toBe(true);
    }
    expect(checkLoginRateLimit(key, 1000)).toBe(false);
    resetLoginRateLimit(key);
    expect(checkLoginRateLimit(key, 1000)).toBe(true);
  });
});
