import { verifyCsrfOrigin } from "@/server/auth/csrf";
import { buildClearSessionCookieHeader } from "@/server/auth/session";
import { jsonError, jsonOk } from "@/server/http";

export async function POST(request: Request) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError("CSRF_FORBIDDEN", "Invalid request origin.", 403);
  }
  return jsonOk(
    { loggedOut: true },
    200,
    { "Set-Cookie": buildClearSessionCookieHeader(request.url) },
  );
}
