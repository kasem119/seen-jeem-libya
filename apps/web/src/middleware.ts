import { NextResponse, type NextRequest } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  ADMIN_SESSION_COOKIE,
  extractSessionToken,
  verifyAdminSession,
} from "@/server/auth/session";
import { resolveAdminJwtSecret } from "@/server/db";

async function loadMiddlewareEnv(): Promise<Record<string, unknown>> {
  const merged: Record<string, unknown> = { ...process.env };
  if (
    typeof merged["ADMIN_JWT_SECRET"] === "string" &&
    merged["ADMIN_JWT_SECRET"].trim().length >= 16
  ) {
    return merged;
  }
  try {
    const { env } = await getCloudflareContext({ async: true });
    Object.assign(merged, env as unknown as Record<string, unknown>);
  } catch {
    // Running outside OpenNext/Cloudflare context (e.g. unit test or plain Edge).
  }
  return merged;
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return NextResponse.next();
  }

  let jwtSecret: string;
  try {
    const envRecord = await loadMiddlewareEnv();
    jwtSecret = resolveAdminJwtSecret(envRecord, { requestUrl: request.url });
  } catch {
    return new NextResponse("Admin authentication is not configured.", {
      status: 500,
    });
  }

  const cookieToken =
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value ??
    extractSessionToken(request);

  if (!cookieToken) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const session = await verifyAdminSession(cookieToken, jwtSecret);
  if (!session) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
