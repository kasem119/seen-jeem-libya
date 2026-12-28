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
  appendAuditLog: mocks.appendAuditLog,
  insertQuestionWithSources: vi.fn(),
}));

import { GET as listQuestions } from "./questions/route";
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

describe("Upgraded Admin Question APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

    const req = new Request(`${ORIGIN}/api/admin/questions?status=pending_review`, {
      method: "GET",
      headers: await authedHeaders("owner"),
    });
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

  it("PATCH /api/admin/questions/[id] edits question in place and writes audit log", async () => {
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
