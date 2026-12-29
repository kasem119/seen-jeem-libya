import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, signAdminSession } from "@/server/auth/session";
import { resolveAdminJwtSecret } from "@/server/db";
import manifest from "@/app/manifest";

const TEST_SECRET = "prelaunch-test-jwt-secret-at-least-32-chars";

const mediaMocks = vi.hoisted(() => ({
  getObject: vi.fn(),
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: vi.fn(async () => ({
    env: {
      DB: {},
      MEDIA: {
        get: mediaMocks.getObject,
      },
      ADMIN_JWT_SECRET: TEST_SECRET,
    },
  })),
  initOpenNextCloudflareForDev: vi.fn(),
}));

import { GET as getMedia } from "@/app/api/media/[...key]/route";
import { middleware } from "@/middleware";

describe("Pre-Launch Security & Hardening Suite (C-01, C-02, H-04, M-03)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("C-01: resolveAdminJwtSecret fail-closed production enforcement", () => {
    it("throws when ADMIN_JWT_SECRET is missing in NODE_ENV=production or NEXTJS_ENV=production", () => {
      expect(() =>
        resolveAdminJwtSecret({}, { nodeEnv: "production" }),
      ).toThrow(/ADMIN_JWT_SECRET/);

      expect(() =>
        resolveAdminJwtSecret(
          { NEXTJS_ENV: "production" },
          { nodeEnv: "development", requestUrl: "http://localhost:3000/admin" },
        ),
      ).toThrow(/ADMIN_JWT_SECRET/);
    });

    it("throws when ADMIN_JWT_SECRET is missing on non-local hostnames even outside production", () => {
      expect(() =>
        resolveAdminJwtSecret(
          {},
          {
            nodeEnv: "development",
            requestUrl: "https://seenjeem.ly/api/admin/auth/me",
          },
        ),
      ).toThrow(/ADMIN_JWT_SECRET/);
    });

    it("permits dev-only fallback strictly when non-production AND local, and prefers configured secret everywhere", () => {
      const localSecret = resolveAdminJwtSecret(
        {},
        {
          nodeEnv: "development",
          requestUrl: "http://localhost:3000/api/admin/auth/me",
        },
      );
      expect(localSecret.length).toBeGreaterThanOrEqual(16);

      const prodConfigured = resolveAdminJwtSecret(
        { ADMIN_JWT_SECRET: TEST_SECRET },
        {
          nodeEnv: "production",
          requestUrl: "https://seenjeem.ly/api/admin/auth/me",
        },
      );
      expect(prodConfigured).toBe(TEST_SECRET);
    });
  });

  describe("C-02: /api/media/[...key] SVG sandbox CSP + MIME allowlist", () => {
    it("serves .svg category covers with Content-Security-Policy: sandbox and X-Content-Type-Options: nosniff", async () => {
      mediaMocks.getObject.mockResolvedValueOnce({
        body: "<svg xmlns='http://www.w3.org/2000/svg'></svg>",
        httpMetadata: { contentType: "image/svg+xml" },
      });

      const res = await getMedia(
        new Request("https://seenjeem.ly/api/media/categories/general.svg"),
        { params: Promise.resolve({ key: ["categories", "general.svg"] }) },
      );

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      const csp = res.headers.get("Content-Security-Policy") ?? "";
      expect(csp).toContain("sandbox");
      expect(csp).toContain("default-src 'none'");
    });

    it("infers image/svg+xml when R2 metadata fell back to application/octet-stream, and rejects unsafe HTML payloads with 415", async () => {
      mediaMocks.getObject.mockResolvedValueOnce({
        body: "<svg></svg>",
        httpMetadata: { contentType: "application/octet-stream" },
      });

      const svgRes = await getMedia(
        new Request(
          "https://seenjeem.ly/api/media/categories/lib-proverbs.svg",
        ),
        {
          params: Promise.resolve({ key: ["categories", "lib-proverbs.svg"] }),
        },
      );
      expect(svgRes.status).toBe(200);
      expect(svgRes.headers.get("Content-Type")).toBe("image/svg+xml");
      expect(svgRes.headers.get("Content-Security-Policy")).toContain(
        "sandbox",
      );

      mediaMocks.getObject.mockResolvedValueOnce({
        body: "<script>alert(1)</script>",
        httpMetadata: { contentType: "text/html" },
      });
      const htmlRes = await getMedia(
        new Request("https://seenjeem.ly/api/media/media/cat/q/payload.html"),
        {
          params: Promise.resolve({
            key: ["media", "cat", "q", "payload.html"],
          }),
        },
      );
      expect(htmlRes.status).toBe(415);
      expect(htmlRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    });
  });

  describe("H-04: Server-side Edge Admin Middleware (/admin/*)", () => {
    it("allows /admin/login publicly, redirects unauthenticated or forged cookies on /admin/* to /admin/login, and passes valid sessions", async () => {
      process.env["ADMIN_JWT_SECRET"] = TEST_SECRET;

      // 1. /admin/login passes without cookie
      const loginRes = await middleware(
        new NextRequest("https://seenjeem.ly/admin/login"),
      );
      expect(loginRes.headers.get("x-middleware-next")).toBe("1");

      // 2. Unauthenticated /admin/questions redirects to /admin/login
      const unauthRes = await middleware(
        new NextRequest("https://seenjeem.ly/admin/questions"),
      );
      expect(unauthRes.status).toBe(307);
      expect(unauthRes.headers.get("location")).toBe(
        "https://seenjeem.ly/admin/login",
      );

      // 3. Forged token redirects to /admin/login
      const forgedToken = await signAdminSession(
        { sub: "attacker", email: "bad@evil.test", role: "owner" },
        "wrong-secret-key-for-forged-token-test",
      );
      const forgedRes = await middleware(
        new NextRequest("https://seenjeem.ly/admin/categories", {
          headers: {
            cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(forgedToken)}`,
          },
        }),
      );
      expect(forgedRes.status).toBe(307);
      expect(forgedRes.headers.get("location")).toBe(
        "https://seenjeem.ly/admin/login",
      );

      // 4. Valid signed token passes through
      const validToken = await signAdminSession(
        { sub: "admin-1", email: "owner@seenjeem.ly", role: "owner" },
        TEST_SECRET,
      );
      const validRes = await middleware(
        new NextRequest("https://seenjeem.ly/admin/questions", {
          headers: {
            cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(validToken)}`,
          },
        }),
      );
      expect(validRes.headers.get("x-middleware-next")).toBe("1");
    });
  });

  describe("M-03: PWA Web App Manifest icons", () => {
    it("declares 192x192, 512x512, maskable, and SVG icons in manifest()", () => {
      const m = manifest();
      expect(m.dir).toBe("rtl");
      expect(m.lang).toBe("ar");
      expect(m.icons?.length).toBeGreaterThanOrEqual(4);
      expect(m.icons).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            src: "/icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          }),
          expect.objectContaining({
            src: "/icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          }),
          expect.objectContaining({
            src: "/icons/icon-maskable-512.png",
            purpose: "maskable",
          }),
        ]),
      );
    });
  });
});
