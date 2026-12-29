import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiResponse, AdminMediaUploadData } from "@sjl/shared";
import { ADMIN_SESSION_COOKIE, signAdminSession } from "@/server/auth/session";
import { MAX_MEDIA_BYTES } from "@/server/media";

const TEST_ORIGIN = "https://seenjeem.ly";
const TEST_JWT_SECRET = "unit-test-jwt-secret-seen-jeem-libya-2026";

const mocks = vi.hoisted(() => {
  const mockDb = { __tag: "mock-d1-drizzle" };
  const mockMediaBucketPut = vi.fn();
  const mockGetServerRuntime = vi.fn();
  const mockAppendAuditLog = vi.fn();
  const mockListAllAdminCategories = vi.fn();
  const mockUpsertAdminCategory = vi.fn();
  const mockSetCategoryActive = vi.fn();
  const mockCategoryExists = vi.fn();
  const mockFindQuestionStatusById = vi.fn();
  const mockInsertQuestionWithSources = vi.fn();
  const mockInsertMediaRecord = vi.fn();
  const mockListMediaRecords = vi.fn();

  return {
    mockDb,
    mockMediaBucketPut,
    mockGetServerRuntime,
    mockAppendAuditLog,
    mockListAllAdminCategories,
    mockUpsertAdminCategory,
    mockSetCategoryActive,
    mockCategoryExists,
    mockFindQuestionStatusById,
    mockInsertQuestionWithSources,
    mockInsertMediaRecord,
    mockListMediaRecords,
  };
});

vi.mock("@/server/db", () => ({
  getServerRuntime: mocks.mockGetServerRuntime,
}));

vi.mock("@sjl/db", () => ({
  appendAuditLog: mocks.mockAppendAuditLog,
  listAllAdminCategories: mocks.mockListAllAdminCategories,
  upsertAdminCategory: mocks.mockUpsertAdminCategory,
  setCategoryActive: mocks.mockSetCategoryActive,
  categoryExists: mocks.mockCategoryExists,
  findQuestionStatusById: mocks.mockFindQuestionStatusById,
  insertQuestionWithSources: mocks.mockInsertQuestionWithSources,
  insertMediaRecord: mocks.mockInsertMediaRecord,
  listMediaRecords: mocks.mockListMediaRecords,
}));

import {
  PATCH as patchCategory,
  POST as postCategory,
} from "./categories/route";
import { POST as postQuestionsImport } from "./questions/import/route";
import { POST as postMedia } from "./media/route";

async function authHeaders(
  role: "owner" | "editor",
  includeOrigin = true,
): Promise<Record<string, string>> {
  const token = await signAdminSession(
    {
      sub: role === "owner" ? "admin-owner-1" : "admin-editor-1",
      email: role === "owner" ? "owner@seenjeem.ly" : "editor@seenjeem.ly",
      role,
    },
    TEST_JWT_SECRET,
  );
  const headers: Record<string, string> = {
    cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
  };
  if (includeOrigin) {
    headers["origin"] = TEST_ORIGIN;
  }
  return headers;
}

function validPngBytes(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52,
  ]);
}

function buildValidImportQuestion(
  id: string,
  status: "draft" | "pending_review" | "approved" | "rejected" | "retired",
) {
  return {
    id,
    categoryId: "lib-history",
    tier: 200,
    type: "open",
    prompt: {
      text: `في أي مدينة أثرية ليبية وُلد الإمبراطور سبتيموس سيفيروس (${id})؟`,
    },
    answer: {
      text: "لبدة الكبرى",
      acceptable: ["لبدة"],
      explanation: "وُلد سبتيموس سيفيروس في مدينة لبدة الكبرى عام 145م.",
    },
    language: "msa",
    difficultyRationale: "معلومة تاريخية أساسية معروفة على نطاق واسع في ليبيا.",
    tags: ["لبدة", "تاريخ قديم"],
    timeSensitive: false,
    sources: [
      {
        url: "https://whc.unesco.org/en/list/183/",
        title: "Archaeological Site of Leptis Magna",
        publisher: "UNESCO World Heritage Centre",
        accessedAt: "2026-04-01",
        quote:
          "Leptis Magna was embellished by Septimius Severus, who was born there.",
      },
      {
        url: "https://www.britannica.com/biography/Septimius-Severus",
        title: "Septimius Severus | Roman Emperor",
        publisher: "Encyclopaedia Britannica",
        accessedAt: "2026-04-01",
        quote: "Septimius Severus was born at Leptis Magna in Tripolitania.",
      },
    ],
    status,
    createdBy: "seed-importer",
    createdAt: "2026-04-01T10:00:00.000Z",
  };
}

describe("Admin API route handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockGetServerRuntime.mockResolvedValue({
      db: mocks.mockDb,
      d1: {},
      mediaBucket: {
        put: mocks.mockMediaBucketPut,
      },
      jwtSecret: TEST_JWT_SECRET,
    });
    mocks.mockUpsertAdminCategory.mockResolvedValue(undefined);
    mocks.mockSetCategoryActive.mockResolvedValue(true);
    mocks.mockCategoryExists.mockResolvedValue(true);
    mocks.mockFindQuestionStatusById.mockResolvedValue(null);
    mocks.mockInsertQuestionWithSources.mockResolvedValue(undefined);
    mocks.mockInsertMediaRecord.mockResolvedValue(undefined);
    mocks.mockAppendAuditLog.mockResolvedValue(undefined);
    mocks.mockMediaBucketPut.mockResolvedValue(undefined);
  });

  describe("POST & PATCH /api/admin/categories", () => {
    const categoryPayload = {
      id: "lib-history",
      nameAr: "تاريخ ليبيا",
      descriptionAr: "محطات وشخصيات ومعالم من التاريخ الليبي عبر العصور",
      sortOrder: 1,
      isActive: true,
    };

    it("enforces CSRF Origin header on POST and PATCH (403 without Origin)", async () => {
      const ownerNoOrigin = await authHeaders("owner", false);

      const postRes = await postCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "POST",
          headers: { ...ownerNoOrigin, "content-type": "application/json" },
          body: JSON.stringify(categoryPayload),
        }),
      );
      expect(postRes.status).toBe(403);
      const postBody = (await postRes.json()) as ApiResponse<never>;
      expect(postBody.ok).toBe(false);
      if (!postBody.ok) {
        expect(postBody.error.code).toBe("CSRF_FORBIDDEN");
      }

      const patchRes = await patchCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "PATCH",
          headers: { ...ownerNoOrigin, "content-type": "application/json" },
          body: JSON.stringify({ id: "lib-history", isActive: false }),
        }),
      );
      expect(patchRes.status).toBe(403);
      const patchBody = (await patchRes.json()) as ApiResponse<never>;
      expect(patchBody.ok).toBe(false);
      if (!patchBody.ok) {
        expect(patchBody.error.code).toBe("CSRF_FORBIDDEN");
      }

      expect(mocks.mockUpsertAdminCategory).not.toHaveBeenCalled();
      expect(mocks.mockSetCategoryActive).not.toHaveBeenCalled();
      expect(mocks.mockAppendAuditLog).not.toHaveBeenCalled();
    });

    it("blocks editor role with 403 on both POST and PATCH", async () => {
      const editorHeaders = await authHeaders("editor");

      const postRes = await postCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "POST",
          headers: { ...editorHeaders, "content-type": "application/json" },
          body: JSON.stringify(categoryPayload),
        }),
      );
      expect(postRes.status).toBe(403);
      const postBody = (await postRes.json()) as ApiResponse<never>;
      expect(postBody.ok).toBe(false);
      if (!postBody.ok) {
        expect(postBody.error.code).toBe("FORBIDDEN");
      }

      const patchRes = await patchCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "PATCH",
          headers: { ...editorHeaders, "content-type": "application/json" },
          body: JSON.stringify({ id: "lib-history", isActive: false }),
        }),
      );
      expect(patchRes.status).toBe(403);
      const patchBody = (await patchRes.json()) as ApiResponse<never>;
      expect(patchBody.ok).toBe(false);
      if (!patchBody.ok) {
        expect(patchBody.error.code).toBe("FORBIDDEN");
      }

      expect(mocks.mockUpsertAdminCategory).not.toHaveBeenCalled();
      expect(mocks.mockSetCategoryActive).not.toHaveBeenCalled();
      expect(mocks.mockAppendAuditLog).not.toHaveBeenCalled();
    });

    it("allows owner on POST (201) and PATCH (200) and records audit log entries", async () => {
      const ownerHeaders = await authHeaders("owner");

      const postRes = await postCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "POST",
          headers: { ...ownerHeaders, "content-type": "application/json" },
          body: JSON.stringify(categoryPayload),
        }),
      );
      expect(postRes.status).toBe(201);
      const postBody = (await postRes.json()) as ApiResponse<{
        id: string;
        isActive: boolean;
      }>;
      expect(postBody).toEqual({
        ok: true,
        data: { id: "lib-history", isActive: true },
      });
      expect(mocks.mockUpsertAdminCategory).toHaveBeenCalledTimes(1);
      expect(mocks.mockUpsertAdminCategory).toHaveBeenCalledWith(mocks.mockDb, {
        id: "lib-history",
        nameAr: categoryPayload.nameAr,
        descriptionAr: categoryPayload.descriptionAr,
        coverMediaId: null,
        sortOrder: 1,
        isActive: true,
      });
      expect(mocks.mockAppendAuditLog).toHaveBeenCalledWith(
        mocks.mockDb,
        expect.objectContaining({
          adminUserId: "admin-owner-1",
          action: "upsert_category",
          entityType: "category",
          entityId: "lib-history",
        }),
      );

      mocks.mockAppendAuditLog.mockClear();

      const patchRes = await patchCategory(
        new Request(`${TEST_ORIGIN}/api/admin/categories`, {
          method: "PATCH",
          headers: { ...ownerHeaders, "content-type": "application/json" },
          body: JSON.stringify({ id: "lib-history", isActive: false }),
        }),
      );
      expect(patchRes.status).toBe(200);
      const patchBody = (await patchRes.json()) as ApiResponse<{
        id: string;
        isActive: boolean;
      }>;
      expect(patchBody).toEqual({
        ok: true,
        data: { id: "lib-history", isActive: false },
      });
      expect(mocks.mockSetCategoryActive).toHaveBeenCalledWith(
        mocks.mockDb,
        "lib-history",
        false,
      );
      expect(mocks.mockAppendAuditLog).toHaveBeenCalledTimes(1);
      expect(mocks.mockAppendAuditLog).toHaveBeenCalledWith(
        mocks.mockDb,
        expect.objectContaining({
          adminUserId: "admin-owner-1",
          action: "unpublish_category",
          entityType: "category",
          entityId: "lib-history",
        }),
      );
    });
  });

  describe("POST /api/admin/questions/import", () => {
    it("rejects an invalid batch with 400 and writes nothing to DB or audit log", async () => {
      const editorHeaders = await authHeaders("editor");

      // Invalid: single source instead of >= 2 distinct source domains
      const invalidBatch = [
        {
          ...buildValidImportQuestion("lib-history-0001", "pending_review"),
          sources: [
            {
              url: "https://whc.unesco.org/en/list/183/",
              title: "Leptis Magna",
              publisher: "UNESCO",
              accessedAt: "2026-04-01",
              quote: "Leptis Magna was embellished by Septimius Severus.",
            },
          ],
        },
      ];

      const res = await postQuestionsImport(
        new Request(`${TEST_ORIGIN}/api/admin/questions/import`, {
          method: "POST",
          headers: { ...editorHeaders, "content-type": "application/json" },
          body: JSON.stringify({ questions: invalidBatch }),
        }),
      );

      expect(res.status).toBe(400);
      const body = (await res.json()) as ApiResponse<never>;
      expect(body.ok).toBe(false);
      if (!body.ok) {
        expect(body.error.code).toBe("VALIDATION_ERROR");
      }
      expect(mocks.mockInsertQuestionWithSources).not.toHaveBeenCalled();
      expect(mocks.mockAppendAuditLog).not.toHaveBeenCalled();
    });

    it("accepts a valid batch, forces status to pending_review even if input claims approved, and logs to admin_audit_log", async () => {
      const ownerHeaders = await authHeaders("owner");

      const batchClaimingApproved = [
        buildValidImportQuestion("lib-history-0001", "approved"),
        buildValidImportQuestion("lib-history-0002", "approved"),
      ];

      const res = await postQuestionsImport(
        new Request(`${TEST_ORIGIN}/api/admin/questions/import`, {
          method: "POST",
          headers: { ...ownerHeaders, "content-type": "application/json" },
          body: JSON.stringify({ questions: batchClaimingApproved }),
        }),
      );

      expect(res.status).toBe(201);
      const body = (await res.json()) as ApiResponse<{
        importedCount: number;
        status: string;
      }>;
      expect(body.ok).toBe(true);
      if (body.ok) {
        expect(body.data.importedCount).toBe(2);
        expect(body.data.status).toBe("pending_review");
      }

      expect(mocks.mockInsertQuestionWithSources).toHaveBeenCalledTimes(2);
      for (const call of mocks.mockInsertQuestionWithSources.mock.calls) {
        const insertedRecord = call[1] as { status: string; createdBy: string };
        expect(insertedRecord.status).toBe("pending_review");
        expect(insertedRecord.createdBy).toBe("owner@seenjeem.ly");
      }

      expect(mocks.mockAppendAuditLog).toHaveBeenCalledTimes(1);
      expect(mocks.mockAppendAuditLog).toHaveBeenCalledWith(
        mocks.mockDb,
        expect.objectContaining({
          adminUserId: "admin-owner-1",
          action: "bulk_import_questions",
          entityType: "question",
          entityId: "lib-history",
          diffSummary: "Imported 2 questions as pending_review",
        }),
      );
    });
  });

  describe("POST /api/admin/media", () => {
    it("rejects oversized files (> 2 MB) with 413", async () => {
      const editorHeaders = await authHeaders("editor");
      const oversizedBytes = new Uint8Array(MAX_MEDIA_BYTES + 1);
      oversizedBytes.set(validPngBytes(), 0);

      const form = new FormData();
      form.append(
        "file",
        new File([oversizedBytes], "oversized.png", { type: "image/png" }),
      );
      form.append("categoryId", "landmarks-pictures");
      form.append("questionId", "landmarks-pictures-0001");
      form.append("altAr", "صورة معلم أثري في ليبيا");

      const res = await postMedia(
        new Request(`${TEST_ORIGIN}/api/admin/media`, {
          method: "POST",
          headers: editorHeaders,
          body: form,
        }),
      );

      expect(res.status).toBe(413);
      const body = (await res.json()) as ApiResponse<never>;
      expect(body.ok).toBe(false);
      if (!body.ok) {
        expect(body.error.code).toBe("FILE_TOO_LARGE");
      }
      expect(mocks.mockMediaBucketPut).not.toHaveBeenCalled();
      expect(mocks.mockInsertMediaRecord).not.toHaveBeenCalled();
      expect(mocks.mockAppendAuditLog).not.toHaveBeenCalled();
    });

    it("rejects fake/non-image bytes with 415 even when filename ends in .png", async () => {
      const editorHeaders = await authHeaders("editor");
      const fakePngBytes = new TextEncoder().encode(
        "<!DOCTYPE html><html><script>alert('xss')</script></html>",
      );

      const form = new FormData();
      form.append(
        "file",
        new File([fakePngBytes], "spoofed-payload.png", { type: "image/png" }),
      );
      form.append("categoryId", "landmarks-pictures");
      form.append("questionId", "landmarks-pictures-0001");
      form.append("altAr", "وصف عربي بديل للصورة");

      const res = await postMedia(
        new Request(`${TEST_ORIGIN}/api/admin/media`, {
          method: "POST",
          headers: editorHeaders,
          body: form,
        }),
      );

      expect(res.status).toBe(415);
      const body = (await res.json()) as ApiResponse<never>;
      expect(body.ok).toBe(false);
      if (!body.ok) {
        expect(body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
      }
      expect(mocks.mockMediaBucketPut).not.toHaveBeenCalled();
      expect(mocks.mockInsertMediaRecord).not.toHaveBeenCalled();
      expect(mocks.mockAppendAuditLog).not.toHaveBeenCalled();
    });

    it("accepts valid PNG magic bytes with 201, uploads to R2, stores metadata, and logs audit entry", async () => {
      const editorHeaders = await authHeaders("editor");
      const png = validPngBytes();

      const form = new FormData();
      form.append("file", new File([png], "arch.png", { type: "image/png" }));
      form.append("categoryId", "landmarks-pictures");
      form.append("questionId", "landmarks-pictures-0001");
      form.append("altAr", "قوس حجري أثري روماني في الساحل الليبي");
      form.append("credit", "Wikimedia Commons");
      form.append("license", "CC-BY-SA-4.0");

      const res = await postMedia(
        new Request(`${TEST_ORIGIN}/api/admin/media`, {
          method: "POST",
          headers: editorHeaders,
          body: form,
        }),
      );

      expect(res.status).toBe(201);
      const body = (await res.json()) as ApiResponse<AdminMediaUploadData>;
      expect(body.ok).toBe(true);
      if (!body.ok) return;

      const uploaded = body.data.media;
      expect(uploaded.mimeType).toBe("image/png");
      expect(uploaded.byteSize).toBe(png.byteLength);
      expect(uploaded.altAr).toBe("قوس حجري أثري روماني في الساحل الليبي");
      expect(uploaded.credit).toBe("Wikimedia Commons");
      expect(uploaded.license).toBe("CC-BY-SA-4.0");
      expect(uploaded.url).toBe(
        `/api/media/media/landmarks-pictures/landmarks-pictures-0001/${uploaded.id}.png`,
      );

      const expectedR2Key = `media/landmarks-pictures/landmarks-pictures-0001/${uploaded.id}.png`;
      expect(mocks.mockMediaBucketPut).toHaveBeenCalledTimes(1);
      expect(mocks.mockMediaBucketPut).toHaveBeenCalledWith(
        expectedR2Key,
        expect.any(ArrayBuffer),
        {
          httpMetadata: {
            contentType: "image/png",
            cacheControl: "public, max-age=31536000, immutable",
          },
        },
      );

      expect(mocks.mockInsertMediaRecord).toHaveBeenCalledTimes(1);
      expect(mocks.mockInsertMediaRecord).toHaveBeenCalledWith(
        mocks.mockDb,
        expect.objectContaining({
          id: uploaded.id,
          r2Key: expectedR2Key,
          mimeType: "image/png",
          byteSize: png.byteLength,
          altAr: "قوس حجري أثري روماني في الساحل الليبي",
          credit: "Wikimedia Commons",
          license: "CC-BY-SA-4.0",
        }),
      );

      expect(mocks.mockAppendAuditLog).toHaveBeenCalledTimes(1);
      expect(mocks.mockAppendAuditLog).toHaveBeenCalledWith(
        mocks.mockDb,
        expect.objectContaining({
          adminUserId: "admin-editor-1",
          action: "upload_media",
          entityType: "media",
          entityId: uploaded.id,
        }),
      );
    });
  });
});
