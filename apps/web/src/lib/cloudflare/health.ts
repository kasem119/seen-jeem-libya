import { getCloudflareContext } from "@opennextjs/cloudflare";

export type BindingHealth = "ok" | "error";

export interface BindingsHealth {
  readonly d1: BindingHealth;
  readonly r2: BindingHealth;
}

export async function getBindingsHealth(): Promise<BindingsHealth> {
  let d1: BindingHealth = "error";
  let r2: BindingHealth = "error";

  try {
    const { env } = await getCloudflareContext({ async: true });

    try {
      const row = await env.DB.prepare("SELECT 1 AS ok").first<{
        ok: number;
      }>();
      if (row?.ok === 1) {
        d1 = "ok";
      } else {
        console.error("[health] D1 check returned unexpected result", { row });
      }
    } catch (error) {
      console.error("[health] D1 connectivity check failed", { error });
    }

    try {
      await env.MEDIA.list({ limit: 1 });
      r2 = "ok";
    } catch (error) {
      console.error("[health] R2 connectivity check failed", { error });
    }
  } catch (error) {
    console.error("[health] Failed to load Cloudflare context", { error });
  }

  return { d1, r2 };
}
