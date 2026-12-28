import { getServerRuntime } from "@/server/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> },
) {
  const { key } = await context.params;
  const r2Key = key.join("/");
  if (
    (!r2Key.startsWith("media/") && !r2Key.startsWith("categories/")) ||
    r2Key.includes("..")
  ) {
    return new Response("Not Found", { status: 404 });
  }

  const { mediaBucket } = await getServerRuntime();
  const object = await mediaBucket.get(r2Key);
  if (!object) {
    return new Response("Not Found", { status: 404 });
  }

  const headers = new Headers();
  headers.set(
    "Content-Type",
    object.httpMetadata?.contentType ?? "application/octet-stream",
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Cache-Control", "public, max-age=31536000, immutable");

  return new Response(object.body as BodyInit, { status: 200, headers });
}
