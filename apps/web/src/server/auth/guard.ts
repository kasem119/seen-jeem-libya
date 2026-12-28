import type { AdminRole } from "@sjl/shared";
import { verifyCsrfOrigin } from "./csrf";
import {
  extractSessionToken,
  verifyAdminSession,
  type AdminSessionClaims,
} from "./session";
import { jsonError } from "../http";
import type { NextResponse } from "next/server";
import type { ApiResponse } from "@sjl/shared";

export type AdminGuardResult =
  | { readonly ok: true; readonly session: AdminSessionClaims }
  | { readonly ok: false; readonly response: NextResponse<ApiResponse<never>> };

export async function requireAdmin(
  request: Request,
  jwtSecret: string,
  allowedRoles: readonly AdminRole[] = ["owner", "editor"],
): Promise<AdminGuardResult> {
  if (!verifyCsrfOrigin(request)) {
    return {
      ok: false,
      response: jsonError("CSRF_FORBIDDEN", "Invalid request origin.", 403),
    };
  }

  const token = extractSessionToken(request);
  if (!token) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Authentication required.", 401),
    };
  }

  const session = await verifyAdminSession(token, jwtSecret);
  if (!session) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Invalid or expired session.", 401),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      ok: false,
      response: jsonError(
        "FORBIDDEN",
        "Insufficient role permissions for this action.",
        403,
      ),
    };
  }

  return { ok: true, session };
}
