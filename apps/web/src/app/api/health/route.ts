import { getBindingsHealth } from "@/lib/cloudflare/health";
import { jsonOk } from "@/server/http";
import type { HealthData } from "@sjl/shared";

export async function GET() {
  const health = await getBindingsHealth();
  const dbOk = health.d1 === "ok";
  const r2Ok = health.r2 === "ok";
  const payload: HealthData = {
    status: dbOk && r2Ok ? "ok" : "degraded",
    db: dbOk,
    r2: r2Ok,
    timestamp: new Date().toISOString(),
  };
  return jsonOk(payload, payload.status === "ok" ? 200 : 503);
}
