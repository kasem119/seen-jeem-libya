import { SignJWT, jwtVerify } from "jose";
import type { AdminRole } from "@sjl/shared";

export const ADMIN_SESSION_COOKIE = "sjl_admin_session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60; // 8 hours

export interface AdminSessionClaims {
  readonly sub: string;
  readonly email: string;
  readonly role: AdminRole;
}

function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signAdminSession(
  claims: AdminSessionClaims,
  secret: string,
): Promise<string> {
  return new SignJWT({ email: claims.email, role: claims.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(encodeSecret(secret));
}

export async function verifyAdminSession(
  token: string,
  secret: string,
): Promise<AdminSessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, encodeSecret(secret), {
      algorithms: ["HS256"],
    });
    const sub = payload.sub;
    const email = payload["email"];
    const role = payload["role"];
    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      (role !== "owner" && role !== "editor")
    ) {
      return null;
    }
    return { sub, email, role };
  } catch {
    return null;
  }
}

export function extractSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const [rawName, ...rest] = pair.trim().split("=");
    if (rawName === ADMIN_SESSION_COOKIE) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return null;
}

export function buildSessionCookieHeader(
  token: string,
  requestUrl: string,
): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    `Max-Age=${SESSION_DURATION_SECONDS}`,
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function buildClearSessionCookieHeader(requestUrl: string): string {
  const isHttps = requestUrl.startsWith("https://");
  const parts = [
    `${ADMIN_SESSION_COOKIE}=`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/",
    "Max-Age=0",
  ];
  if (isHttps) {
    parts.push("Secure");
  }
  return parts.join("; ");
}
