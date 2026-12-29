import { getCloudflareContext } from "@opennextjs/cloudflare";
import { createDb, type SjlDatabase } from "@sjl/db";

const LOCAL_DEV_ONLY_JWT_SECRET =
  "local-dev-only-ephemeral-jwt-secret-not-for-prod";

function isExplicitlyLocalUrl(urlOrHost: string | undefined): boolean {
  if (!urlOrHost) return true;
  try {
    const hostname = urlOrHost.includes("://")
      ? new URL(urlOrHost).hostname.toLowerCase()
      : (urlOrHost.split(":")[0]?.toLowerCase() ?? "");
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".local")
    );
  } catch {
    return false;
  }
}

export interface ResolveJwtSecretOptions {
  readonly nodeEnv?: string | undefined;
  readonly requestUrl?: string | undefined;
}

/**
 * Resolves ADMIN_JWT_SECRET with fail-closed semantics in production.
 * Allows an ephemeral dev-only secret ONLY when NODE_ENV !== 'production',
 * NEXTJS_ENV !== 'production', and the request origin (when supplied) is local.
 */
export function resolveAdminJwtSecret(
  envRecord: Readonly<Record<string, unknown>>,
  options?: ResolveJwtSecretOptions,
): string {
  const configured = envRecord["ADMIN_JWT_SECRET"];
  if (typeof configured === "string" && configured.trim().length >= 16) {
    return configured.trim();
  }

  const nodeEnv = options?.nodeEnv ?? process.env.NODE_ENV;
  const nextjsEnv =
    typeof envRecord["NEXTJS_ENV"] === "string"
      ? envRecord["NEXTJS_ENV"]
      : undefined;
  const isProduction = nodeEnv === "production" || nextjsEnv === "production";

  if (isProduction || !isExplicitlyLocalUrl(options?.requestUrl)) {
    throw new Error(
      "CRITICAL: ADMIN_JWT_SECRET (>=16 chars) is missing. Refusing fallback JWT secret in production or non-local runtime.",
    );
  }

  return LOCAL_DEV_ONLY_JWT_SECRET;
}

export interface ServerRuntimeContext {
  readonly db: SjlDatabase;
  readonly d1: D1Database;
  readonly mediaBucket: R2Bucket;
  readonly jwtSecret: string;
}

export async function getServerRuntime(
  request?: Request,
): Promise<ServerRuntimeContext> {
  const { env } = await getCloudflareContext({ async: true });
  const envRecord = env as unknown as Record<string, unknown>;
  const mergedEnv: Record<string, unknown> = {
    ...process.env,
    ...envRecord,
  };
  const jwtSecret = resolveAdminJwtSecret(mergedEnv, {
    requestUrl: request?.url,
  });

  return {
    db: createDb(env.DB),
    d1: env.DB,
    mediaBucket: env.MEDIA,
    jwtSecret,
  };
}
