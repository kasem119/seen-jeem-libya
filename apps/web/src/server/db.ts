import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createDb, type SjlDatabase } from "@sjl/db";

export interface ServerRuntimeContext {
  readonly db: SjlDatabase;
  readonly d1: D1Database;
  readonly mediaBucket: R2Bucket;
  readonly jwtSecret: string;
}

export async function getServerRuntime(): Promise<ServerRuntimeContext> {
  const { env } = await getCloudflareContext({ async: true });
  const envRecord = env as unknown as Record<string, unknown>;
  const jwtSecret =
    typeof envRecord["ADMIN_JWT_SECRET"] === "string" &&
    envRecord["ADMIN_JWT_SECRET"].length >= 16
      ? envRecord["ADMIN_JWT_SECRET"]
      : "local-dev-only-change-in-production-secret";

  return {
    db: createDb(env.DB),
    d1: env.DB,
    mediaBucket: env.MEDIA,
    jwtSecret,
  };
}
