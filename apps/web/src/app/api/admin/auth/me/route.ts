import { findAdminUserById } from "@sjl/db";
import type { AdminSessionData } from "@sjl/shared";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";

export async function GET(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  const user = await findAdminUserById(db, guard.session.sub);
  if (!user) {
    return jsonError("UNAUTHORIZED", "Session user no longer exists.", 401);
  }

  const data: AdminSessionData = { user };
  return jsonOk(data);
}
