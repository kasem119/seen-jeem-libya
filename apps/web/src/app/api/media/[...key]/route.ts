import { getServerRuntime } from "@/server/db";

const ALLOWED_MEDIA_MIMES = new Set([
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/avif",
  "image/svg+xml",
]);

function inferMimeFromKey(r2Key: string): string | null {
  const lower = r2Key.toLowerCase();
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".avif")) return "image/avif";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return null;
}

export async function GET(
  request: Request,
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

  const { mediaBucket } = await getServerRuntime(request);
  const object = await mediaBucket.get(r2Key);
  if (!object) {
    return new Response("Not Found", { status: 404 });
  }

  const metaMime = object.httpMetadata?.contentType?.split(";")[0]?.trim();
  const inferredMime = inferMimeFromKey(r2Key);
  const resolvedMime =
    metaMime && ALLOWED_MEDIA_MIMES.has(metaMime)
      ? metaMime
      : inferredMime && ALLOWED_MEDIA_MIMES.has(inferredMime)
        ? inferredMime
        : null;

  if (!resolvedMime) {
    return new Response("Unsupported Media Type", {
      status: 415,
      headers: { "X-Content-Type-Options": "nosniff" },
    });
  }

  const isSvg =
    resolvedMime === "image/svg+xml" || r2Key.toLowerCase().endsWith(".svg");

  const headers = new Headers();
  headers.set("Content-Type", resolvedMime);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set(
    "Content-Security-Policy",
    isSvg
      ? "sandbox; default-src 'none'; style-src 'unsafe-inline'"
      : "default-src 'none'; sandbox",
  );
  headers.set("Cache-Control", "public, max-age=31536000, immutable");

  return new Response(object.body as BodyInit, { status: 200, headers });
}
