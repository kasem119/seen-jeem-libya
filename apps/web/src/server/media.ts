export const MAX_MEDIA_BYTES = 2 * 1024 * 1024; // 2 MB

export type AllowedImageMime =
  | "image/webp"
  | "image/jpeg"
  | "image/png"
  | "image/avif";

const MIME_TO_EXT: Readonly<Record<AllowedImageMime, string>> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/avif": "avif",
};

/**
 * Inspects image magic bytes instead of trusting client-supplied MIME headers.
 */
export function detectAllowedImageMime(
  bytes: Uint8Array,
): AllowedImageMime | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    (bytes[11] === 0x66 || bytes[11] === 0x73)
  ) {
    return "image/avif";
  }

  return null;
}

export function extensionForMime(mime: AllowedImageMime): string {
  return MIME_TO_EXT[mime];
}

export function buildMediaR2Key(
  categoryId: string,
  questionId: string,
  mime: AllowedImageMime,
  randomId = crypto.randomUUID(),
): string {
  const safeCat = categoryId.replace(/[^a-z0-9-]/gi, "").slice(0, 48) || "misc";
  const safeQ = questionId.replace(/[^a-z0-9-]/gi, "").slice(0, 64) || "cover";
  return `media/${safeCat}/${safeQ}/${randomId}.${extensionForMime(mime)}`;
}
