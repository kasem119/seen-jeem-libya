import { beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_SESSION_COOKIE, signAdminSession } from "@/server/auth/session";
import type { AdminRole } from "@sjl/shared";

const TEST_SECRET = "test-secret-for-admin-apis-unit-suite-32bytes";
const ORIGIN = "https://seenjeem.ly";

const mocks = vi.hoisted(() => ({
  db: {} as unknown,
  mediaBucket: { put: vi.fn() },
  listAdminQuestions: vi.fn(),
  updateAdminQuestion: vi.fn(),
  updateQuestionStatus: vi.fn(),
  categoryExists: vi.fn(),
  findQuestionStatusById: vi.fn(),
  insertQuestionWithSources: vi.fn(),
  appendAuditLog: vi.fn(),
}));

vi.mock("@/server/db", () => ({
  getServerRuntime: vi.fn(async () => ({
    db: mocks.db,
    d1: {} as unknown,
    mediaBucket: mocks.mediaBucket,
    jwtSecret: TEST_SECRET,
  })),
}));

vi.mock("@sjl/db", () => ({
  listAdminQuestions: mocks.listAdminQuestions,
  updateAdminQuestion: mocks.updateAdminQuestion,
  updateQuestionStatus: mocks.updateQuestionStatus,
  categoryExists: mocks.categoryExists,
  findQuestionStatusById: mocks.findQuestionStatusById,
  appendAuditLog: mocks.appendAuditLog,
  insertQuestionWithSources: mocks.insertQuestionWithSources,
}));

import {
  GET as listQuestions,
  POST as createQuestion,
} from "./questions/route";
import { PATCH as editQuestion } from "./questions/[id]/route";
import { PATCH as updateStatus } from "./questions/[id]/status/route";

async function authedHeaders(role: AdminRole): Promise<Record<string, string>> {
  const token = await signAdminSession(
    { sub: `user-${role}`, email: `${role}@sjl.ly`, role },
    TEST_SECRET,
  );
  return {
    origin: ORIGIN,
    "content-type": "application/json",
    cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
  };
}

function makeValidQuestionPayload(id: string, categoryId = "lib-history") {
  return {
    id,
    categoryId,
    tier: 200,
    type: "open",
    prompt: { text: "ما اسم المدينة الأثرية الليبية شرق الخمس؟" },
    answer: {
      text: "لبدة الكبرى",
      acceptable: ["لبدة"],
      explanation: "مدينة رومانية تاريخية على ساحل البحر المتوسط.",
    },
    language: "msa",
    difficultyRationale: "سؤال تاريخي مباشر ومشهور للجمهور العام.",
    tags: ["لبدة", "تاريخ"],
    timeSensitive: false,
    sources: [
      {
        url: "https://whc.unesco.org/en/list/183/",
        title: "Archaeological Site of Leptis Magna",
        publisher: "UNESCO",
        accessedAt: "2026-12-28",
        quote: "Leptis Magna was a prominent city of the Roman Empire.",
      },
      {
        url: "https://www.britannica.com/place/Leptis-Magna",
        title: "Leptis Magna | Ancient City",
        publisher: "Britannica",
        accessedAt: "2026-12-28",
        quote:
          "Leptis Magna, largest city of the ancient region of Tripolitania.",
      },
    ],
    status: "pending_review",
    createdBy: "editor@sjl.ly",
    createdAt: "2026-12-28T12:00:00.000Z",
  };
}

describe("Upgraded Admin Question APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.categoryExists.mockResolvedValue(true);
    mocks.findQuestionStatusById.mockResolvedValue({
      id: "lib-history-0001",
      status: "pending_review",
    });
  });

  it("GET /api/admin/questions returns parsed sources[], tags[], and altAnswers[]", async () => {
    mocks.listAdminQuestions.mockResolvedValueOnce([
      {
        id: "lib-history-0001",
        categoryId: "lib-history",
        tier: 200,
        promptText: "سؤال تجريبي",
        answerText: "إجابة",
        acceptableAnswers: ["بديل"],
        altAnswers: ["بديل"],
        tags: ["ليبيا"],
        sources: [
          {
            id: "s1",
            url: "https://whc.unesco.org/en/list/183",
            domain: "whc.unesco.org",
            title: "Leptis Magna",
            publisher: "UNESCO",
            accessedAt: "2026-12-28",
            quote: "Archaeological site.",
          },
        ],
      },
    ]);

    const req = new Request(
      `${ORIGIN}/api/admin/questions?status=pending_review`,
      {
        method: "GET",
        headers: await authedHeaders("owner"),
      },
    );
    const res = await listQuestions(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      data: {
        questions: {
          sources: unknown[];
          tags: string[];
          altAnswers: string[];
        }[];
      };
    };
    expect(body.ok).toBe(true);
    expect(body.data.questions[0]?.sources).toHaveLength(1);
    expect(body.data.questions[0]?.tags).toEqual(["ليبيا"]);
    expect(body.data.questions[0]?.altAnswers).toEqual(["بديل"]);
  });

  it("PATCH /api/admin/questions/[id] edits pending_review question in place and writes audit log", async () => {
    mocks.updateAdminQuestion.mockResolvedValueOnce(true);

    const req = new Request(`${ORIGIN}/api/admin/questions/lib-history-0001`, {
      method: "PATCH",
      headers: await authedHeaders("editor"),
      body: JSON.stringify({
        promptText: "ما اسم المدينة الأثرية الرومانية شرق طرابلس؟",
        answerText: "لبدة الكبرى",
        altAnswers: ["لبدة"],
        tier: 200,
      }),
    });
    const res = await editQuestion(req, {
      params: Promise.resolve({ id: "lib-history-0001" }),
    });
    expect(res.status).toBe(200);
    expect(mocks.updateAdminQuestion).toHaveBeenCalledTimes(1);
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      mocks.db,
      expect.objectContaining({
        action: "edit_question",
        entityId: "lib-history-0001",
      }),
    );
  });

  it("H-02: auto-demotes an approved question back to pending_review when edited by editor, while preserving approved for owner", async () => {
    mocks.findQuestionStatusById.mockResolvedValue({
      id: "lib-history-0001",
      status: "approved",
    });
    mocks.updateAdminQuestion.mockResolvedValue(true);

    // 1. Editor edits approved question -> demoted to pending_review
    const editorReq = new Request(
      `${ORIGIN}/api/admin/questions/lib-history-0001`,
      {
        method: "PATCH",
        headers: await authedHeaders("editor"),
        body: JSON.stringify({
          promptText: "نص معدّل بواسطة محرر لسؤال معتمد سابقاً؟",
        }),
      },
    );
    const editorRes = await editQuestion(editorReq, {
      params: Promise.resolve({ id: "lib-history-0001" }),
    });
    expect(editorRes.status).toBe(200);
    const editorBody = (await editorRes.json()) as {
      ok: boolean;
      data: { status: string };
    };
    expect(editorBody.data.status).toBe("pending_review");
    expect(mocks.updateAdminQuestion).toHaveBeenCalledWith(
      mocks.db,
      "lib-history-0001",
      expect.objectContaining({
        status: "pending_review",
        reviewedBy: null,
      }),
    );
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      mocks.db,
      expect.objectContaining({
        action: "edit_question_demoted",
        entityId: "lib-history-0001",
      }),
    );

    vi.clearAllMocks();
    mocks.findQuestionStatusById.mockResolvedValue({
      id: "lib-history-0001",
      status: "approved",
    });
    mocks.updateAdminQuestion.mockResolvedValue(true);

    // 2. Owner edits approved question -> stays approved
    const ownerReq = new Request(
      `${ORIGIN}/api/admin/questions/lib-history-0001`,
      {
        method: "PATCH",
        headers: await authedHeaders("owner"),
        body: JSON.stringify({
          promptText: "نص معدّل مباشرة بواسطة المالك مع بقاء الاعتماد؟",
        }),
      },
    );
    const ownerRes = await editQuestion(ownerReq, {
      params: Promise.resolve({ id: "lib-history-0001" }),
    });
    expect(ownerRes.status).toBe(200);
    const ownerBody = (await ownerRes.json()) as {
      ok: boolean;
      data: { status: string };
    };
    expect(ownerBody.data.status).toBe("approved");
  });

  it("H-05 & M-04: accepts dynamic DB categories, rejects nonexistent categories with 400, and returns 409 Conflict on duplicate question ID", async () => {
    // 1. Dynamic category present in DB -> 201 Created
    mocks.categoryExists.mockResolvedValueOnce(true);
    mocks.findQuestionStatusById.mockResolvedValueOnce(null);
    mocks.insertQuestionWithSources.mockResolvedValueOnce(undefined);

    const createDynamicReq = new Request(`${ORIGIN}/api/admin/questions`, {
      method: "POST",
      headers: await authedHeaders("editor"),
      body: JSON.stringify(
        makeValidQuestionPayload("lib-music-0001", "lib-music"),
      ),
    });
    const createDynamicRes = await createQuestion(createDynamicReq);
    expect(createDynamicRes.status).toBe(201);

    // 2. Duplicate ID already exists in DB -> 409 Conflict
    mocks.categoryExists.mockResolvedValueOnce(true);
    mocks.findQuestionStatusById.mockResolvedValueOnce({
      id: "lib-music-0001",
      status: "pending_review",
    });
    const dupReq = new Request(`${ORIGIN}/api/admin/questions`, {
      method: "POST",
      headers: await authedHeaders("editor"),
      body: JSON.stringify(
        makeValidQuestionPayload("lib-music-0001", "lib-music"),
      ),
    });
    const dupRes = await createQuestion(dupReq);
    expect(dupRes.status).toBe(409);

    // 3. Unknown category not in DB -> 400 UNKNOWN_CATEGORY
    mocks.categoryExists.mockResolvedValueOnce(false);
    const missingCatReq = new Request(`${ORIGIN}/api/admin/questions`, {
      method: "POST",
      headers: await authedHeaders("editor"),
      body: JSON.stringify(
        makeValidQuestionPayload("missing-cat-0001", "missing-cat"),
      ),
    });
    const missingCatRes = await createQuestion(missingCatReq);
    expect(missingCatRes.status).toBe(400);
  });

  it("PATCH /api/admin/questions/[id]/status allows owner to set rejected and blocks editor", async () => {
    mocks.updateQuestionStatus.mockResolvedValueOnce(true);

    const editorReq = new Request(
      `${ORIGIN}/api/admin/questions/lib-history-0001/status`,
      {
        method: "PATCH",
        headers: await authedHeaders("editor"),
        body: JSON.stringify({ status: "rejected" }),
      },
    );
    const editorRes = await updateStatus(editorReq, {
      params: Promise.resolve({ id: "lib-history-0001" }),
    });
    expect(editorRes.status).toBe(403);

    const ownerReq = new Request(
      `${ORIGIN}/api/admin/questions/lib-history-0001/status`,
      {
        method: "PATCH",
        headers: await authedHeaders("owner"),
        body: JSON.stringify({ status: "rejected" }),
      },
    );
    const ownerRes = await updateStatus(ownerReq, {
      params: Promise.resolve({ id: "lib-history-0001" }),
    });
    expect(ownerRes.status).toBe(200);
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      mocks.db,
      expect.objectContaining({
        action: "status_rejected",
        entityId: "lib-history-0001",
      }),
    );
  });
});
