import { appendAuditLog, insertMediaRecord, listMediaRecords } from "@sjl/db";
import type { AdminMediaUploadData } from "@sjl/shared";
import { requireAdmin } from "@/server/auth/guard";
import { getServerRuntime } from "@/server/db";
import { jsonError, jsonOk } from "@/server/http";
import {
  MAX_MEDIA_BYTES,
  buildMediaR2Key,
  detectAllowedImageMime,
} from "@/server/media";

export async function GET(request: Request) {
  const { db, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  const records = await listMediaRecords(db);
  return jsonOk({
    media: records.map((r) => ({
      id: r.id,
      url: `/api/media/${r.r2Key}`,
      mimeType: r.mimeType,
      byteSize: r.byteSize,
      altAr: r.altAr,
      credit: r.credit ?? null,
      license: r.license ?? null,
    })),
    total: records.length,
  });
}

export async function POST(request: Request) {
  const { db, mediaBucket, jwtSecret } = await getServerRuntime(request);
  const guard = await requireAdmin(request, jwtSecret, ["owner", "editor"]);
  if (!guard.ok) return guard.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError(
      "INVALID_MULTIPART",
      "Expected multipart/form-data upload.",
      400,
    );
  }

  const file = formData.get("file");
  const categoryId = String(formData.get("categoryId") ?? "misc");
  const questionId = String(formData.get("questionId") ?? "cover");
  const altAr = String(formData.get("altAr") ?? "").trim();
  const credit = String(formData.get("credit") ?? "").trim() || null;
  const license = String(formData.get("license") ?? "").trim() || null;

  if (!(file instanceof File)) {
    return jsonError("MISSING_FILE", "Image file field is required.", 400);
  }
  if (altAr.length < 3 || altAr.length > 200) {
    return jsonError(
      "INVALID_ALT",
      "Arabic alt text (altAr) must be between 3 and 200 characters.",
      400,
    );
  }
  if (file.size === 0 || file.size > MAX_MEDIA_BYTES) {
    return jsonError(
      "FILE_TOO_LARGE",
      "Image must be between 1 byte and 2 MB.",
      413,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detectedMime = detectAllowedImageMime(bytes);
  if (!detectedMime) {
    return jsonError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Only valid WebP, JPEG, PNG, or AVIF images are allowed.",
      415,
    );
  }

  const mediaId = crypto.randomUUID();
  const r2Key = buildMediaR2Key(categoryId, questionId, detectedMime, mediaId);
  const createdAt = new Date().toISOString();

  await mediaBucket.put(r2Key, arrayBuffer, {
    httpMetadata: {
      contentType: detectedMime,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  await insertMediaRecord(db, {
    id: mediaId,
    r2Key,
    mimeType: detectedMime,
    byteSize: bytes.byteLength,
    altAr,
    credit,
    license,
    createdAt,
  });

  await appendAuditLog(db, {
    id: crypto.randomUUID(),
    adminUserId: guard.session.sub,
    action: "upload_media",
    entityType: "media",
    entityId: mediaId,
    diffSummary: `Uploaded ${detectedMime} (${bytes.byteLength} bytes) to ${r2Key}`,
  });

  const data: AdminMediaUploadData = {
    media: {
      id: mediaId,
      url: `/api/media/${r2Key}`,
      mimeType: detectedMime,
      byteSize: bytes.byteLength,
      altAr,
      credit,
      license,
    },
  };
  return jsonOk(data, 201);
}
