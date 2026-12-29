import { describe, expect, it } from "vitest";
import {
  MAX_MEDIA_BYTES,
  buildMediaR2Key,
  detectAllowedImageMime,
  extensionForMime,
} from "./media";

function asciiBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe("server/media helpers", () => {
  it("enforces a 2 MB maximum media byte limit", () => {
    expect(MAX_MEDIA_BYTES).toBe(2 * 1024 * 1024);
  });

  describe("detectAllowedImageMime", () => {
    it("detects valid PNG magic bytes", () => {
      const png = new Uint8Array([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
        0x49, 0x48, 0x44, 0x52,
      ]);
      expect(detectAllowedImageMime(png)).toBe("image/png");
    });

    it("detects valid JPEG magic bytes (JFIF and EXIF)", () => {
      const jpegJfif = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      ]);
      const jpegExif = new Uint8Array([
        0xff, 0xd8, 0xff, 0xe1, 0x00, 0x16, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
      ]);
      expect(detectAllowedImageMime(jpegJfif)).toBe("image/jpeg");
      expect(detectAllowedImageMime(jpegExif)).toBe("image/jpeg");
    });

    it("detects valid WebP magic bytes (RIFF....WEBP)", () => {
      const webp = new Uint8Array([
        0x52,
        0x49,
        0x46,
        0x46, // RIFF
        0x24,
        0x00,
        0x00,
        0x00, // chunk size
        0x57,
        0x45,
        0x42,
        0x50, // WEBP
        0x56,
        0x50,
        0x38,
        0x20, // VP8
      ]);
      expect(detectAllowedImageMime(webp)).toBe("image/webp");
    });

    it("detects valid AVIF magic bytes (ftypavif and ftypavis)", () => {
      const avifStill = new Uint8Array([
        0x00,
        0x00,
        0x00,
        0x1c, // box size
        0x66,
        0x74,
        0x79,
        0x70, // ftyp
        0x61,
        0x76,
        0x69,
        0x66, // avif
      ]);
      const avifSequence = new Uint8Array([
        0x00,
        0x00,
        0x00,
        0x20, // box size
        0x66,
        0x74,
        0x79,
        0x70, // ftyp
        0x61,
        0x76,
        0x69,
        0x73, // avis
      ]);
      expect(detectAllowedImageMime(avifStill)).toBe("image/avif");
      expect(detectAllowedImageMime(avifSequence)).toBe("image/avif");
    });

    it("rejects empty and truncated (< 12 bytes) byte buffers", () => {
      expect(detectAllowedImageMime(new Uint8Array(0))).toBeNull();
      // 8-byte PNG signature without remaining header bytes
      expect(
        detectAllowedImageMime(
          new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        ),
      ).toBeNull();
      // 3-byte JPEG SOI+marker truncated under 12 bytes
      expect(
        detectAllowedImageMime(new Uint8Array([0xff, 0xd8, 0xff])),
      ).toBeNull();
      // 11-byte truncated WebP header
      expect(
        detectAllowedImageMime(
          new Uint8Array([
            0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42,
          ]),
        ),
      ).toBeNull();
    });

    it("rejects spoofed text, HTML, SVG, GIF, RIFF-WAVE, and MP4 payloads", () => {
      expect(
        detectAllowedImageMime(
          asciiBytes("plain text pretending to be an image file"),
        ),
      ).toBeNull();
      expect(
        detectAllowedImageMime(
          asciiBytes(
            "<!DOCTYPE html><html><body><script>alert(1)</script></body></html>",
          ),
        ),
      ).toBeNull();
      expect(
        detectAllowedImageMime(
          asciiBytes(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>',
          ),
        ),
      ).toBeNull();
      expect(
        detectAllowedImageMime(asciiBytes("GIF89a0123456789abcdef")),
      ).toBeNull();
      // RIFF container with WAVE instead of WEBP
      expect(
        detectAllowedImageMime(
          new Uint8Array([
            0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56,
            0x45,
          ]),
        ),
      ).toBeNull();
      // ISO BMFF ftypisom (MP4, not AVIF)
      expect(
        detectAllowedImageMime(
          new Uint8Array([
            0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f,
            0x6d,
          ]),
        ),
      ).toBeNull();
    });
  });

  describe("extensionForMime", () => {
    it("maps each allowed image MIME type to its canonical file extension", () => {
      expect(extensionForMime("image/png")).toBe("png");
      expect(extensionForMime("image/jpeg")).toBe("jpg");
      expect(extensionForMime("image/webp")).toBe("webp");
      expect(extensionForMime("image/avif")).toBe("avif");
    });
  });

  describe("buildMediaR2Key", () => {
    it("builds a deterministic R2 key for clean category and question slugs", () => {
      expect(
        buildMediaR2Key(
          "landmarks-pictures",
          "landmarks-pictures-0001",
          "image/webp",
          "fixed-uuid-1234",
        ),
      ).toBe(
        "media/landmarks-pictures/landmarks-pictures-0001/fixed-uuid-1234.webp",
      );
    });

    it("generates a random UUID filename when randomId is omitted", () => {
      const key = buildMediaR2Key(
        "lib-history",
        "lib-history-0002",
        "image/jpeg",
      );
      expect(key).toMatch(
        /^media\/lib-history\/lib-history-0002\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/i,
      );
    });

    it("sanitizes path traversal sequences, slashes, and unsafe characters", () => {
      const key = buildMediaR2Key(
        "../../etc/passwd",
        "..\\..\\admin/secret?token=1#hash",
        "image/png",
        "safe-id",
      );
      expect(key).toBe("media/etcpasswd/adminsecrettoken1hash/safe-id.png");
      expect(key).not.toContain("..");
      expect(key.split("/")).toHaveLength(4);
    });

    it("falls back to misc/cover when sanitized inputs become empty and truncates long slugs", () => {
      expect(
        buildMediaR2Key("../..", "///...", "image/avif", "fallback-id"),
      ).toBe("media/misc/cover/fallback-id.avif");

      const longCat = "a".repeat(80);
      const longQuestion = "q".repeat(100);
      const truncatedKey = buildMediaR2Key(
        longCat,
        longQuestion,
        "image/png",
        "trunc-id",
      );
      expect(truncatedKey).toBe(
        `media/${"a".repeat(48)}/${"q".repeat(64)}/trunc-id.png`,
      );
    });
  });
});
