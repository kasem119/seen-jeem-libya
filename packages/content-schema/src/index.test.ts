import { describe, expect, it } from "vitest";
import {
  CATEGORY_IDS,
  categoryIdSchema,
  launchCategoryIdSchema,
  normalizeDomain,
  questionMediaSchema,
  questionSchema,
  validateQuestionBatch,
  type TriviaQuestionInput,
} from "./index";

function makeValidQuestion(
  overrides: Partial<TriviaQuestionInput> = {},
): TriviaQuestionInput {
  return {
    id: "lib-history-0001",
    categoryId: "lib-history",
    tier: 200,
    type: "open",
    prompt: {
      text: "في أي سنة نالت ليبيا استقلالها رسمياً؟",
    },
    answer: {
      text: "1951",
      acceptable: ["24 ديسمبر 1951"],
      explanation:
        "أعلن الملك إدريس السنوسي استقلال المملكة الليبية المتحدة في 24 ديسمبر 1951.",
    },
    language: "msa",
    difficultyRationale:
      "سؤال تاريخي أساسي ومعروف على نطاق واسع في المناهج الليبية.",
    tags: ["استقلال", "تاريخ-حديث"],
    timeSensitive: false,
    sources: [
      {
        url: "https://www.britannica.com/place/Libya/History",
        title: "Libya - Independence",
        publisher: "Encyclopaedia Britannica",
        accessedAt: "2026-03-01",
        quote:
          "Libya declared its independence as the United Kingdom of Libya on December 24, 1951.",
      },
      {
        url: "https://ar.wikipedia.org/wiki/استقلال_ليبيا",
        title: "استقلال ليبيا",
        publisher: "ويكيبيديا العربية",
        accessedAt: "2026-03-01",
        quote:
          "أُعلن استقلال ليبيا في 24 ديسمبر 1951 باسم المملكة الليبية المتحدة.",
      },
    ],
    verification: {
      verifiedBy: "gemini-carbon",
      verifiedAt: "2026-03-01T12:00:00Z",
      notes: "تطابق تام بين المصدرين.",
    },
    status: "pending_review",
    createdBy: "gemini-helium",
    reviewedBy: "owner-admin",
    createdAt: "2026-03-01T10:00:00Z",
    ...overrides,
  };
}

describe("CATEGORY_IDS, launchCategoryIdSchema & dynamic categoryIdSchema", () => {
  it("contains 10 unique launch category slugs", () => {
    expect(CATEGORY_IDS).toHaveLength(10);
    expect(new Set(CATEGORY_IDS).size).toBe(10);
  });

  it("validates static launch category slugs via launchCategoryIdSchema and dynamic admin slugs via categoryIdSchema", () => {
    for (const slug of CATEGORY_IDS) {
      expect(launchCategoryIdSchema.safeParse(slug).success).toBe(true);
      expect(categoryIdSchema.safeParse(slug).success).toBe(true);
    }
    expect(launchCategoryIdSchema.safeParse("lib-music").success).toBe(false);
    expect(categoryIdSchema.safeParse("lib-music").success).toBe(true);
    expect(
      questionSchema.safeParse(
        makeValidQuestion({
          id: "lib-music-0001",
          categoryId: "lib-music",
        }),
      ).success,
    ).toBe(true);
    expect(categoryIdSchema.safeParse("INVALID_UPPER").success).toBe(false);
    expect(categoryIdSchema.safeParse("-bad-prefix").success).toBe(false);
    expect(categoryIdSchema.safeParse("a").success).toBe(false);
  });
});

describe("normalizeDomain", () => {
  it("normalizes URLs by lowercasing and stripping leading www.", () => {
    expect(normalizeDomain("https://WWW.Britannica.COM/place/Libya")).toBe(
      "britannica.com",
    );
    expect(normalizeDomain("https://ar.wikipedia.org/wiki/ليبيا")).toBe(
      "ar.wikipedia.org",
    );
  });

  it("falls back gracefully to lowercased raw string when URL parsing fails", () => {
    expect(normalizeDomain("Not-A-Valid-URL")).toBe("not-a-valid-url");
  });
});

describe("questionMediaSchema", () => {
  it("accepts media with r2Key, localPath, or both, and rejects when neither is provided", () => {
    const baseMedia = {
      kind: "image" as const,
      alt: "صورة قوس ماركوس أوريليوس في طرابلس",
      credit: "Wikimedia Commons",
      license: "CC BY-SA 4.0",
    };

    expect(
      questionMediaSchema.safeParse({
        ...baseMedia,
        r2Key: "landmarks/marcus-arch.webp",
      }).success,
    ).toBe(true);

    expect(
      questionMediaSchema.safeParse({
        ...baseMedia,
        localPath: "content/media/marcus-arch.webp",
      }).success,
    ).toBe(true);

    const missingLocation = questionMediaSchema.safeParse(baseMedia);
    expect(missingLocation.success).toBe(false);
  });
});

describe("questionSchema", () => {
  it("accepts a well-formed open question with 2 distinct sources (at most 1 Wikipedia)", () => {
    const parsed = questionSchema.safeParse(makeValidQuestion());
    expect(parsed.success).toBe(true);
  });

  it("accepts a well-formed MCQ question with 4 options and exactly 1 correct option", () => {
    const mcq = makeValidQuestion({
      id: "football-0002",
      categoryId: "football",
      tier: 400,
      type: "mcq",
      language: "ly-dialect",
      options: [
        { id: "a", text: "الاتحاد", isCorrect: true },
        { id: "b", text: "الأهلي طرابلس", isCorrect: false },
        { id: "c", text: "الأهلي بنغازي", isCorrect: false },
        { id: "d", text: "النصر", isCorrect: false },
      ],
    });
    expect(questionSchema.safeParse(mcq).success).toBe(true);
  });

  it("rejects MCQ questions missing options or having 0 or >=2 correct options", () => {
    const mcqNoOptions = makeValidQuestion({ type: "mcq" });
    const resNoOptions = questionSchema.safeParse(mcqNoOptions);
    expect(resNoOptions.success).toBe(false);
    if (!resNoOptions.success) {
      expect(
        resNoOptions.error.issues.some((i) =>
          i.message.includes("MCQ questions require 4 options"),
        ),
      ).toBe(true);
    }

    const mcqTwoCorrect = makeValidQuestion({
      type: "mcq",
      options: [
        { id: "a", text: "خيار 1", isCorrect: true },
        { id: "b", text: "خيار 2", isCorrect: true },
        { id: "c", text: "خيار 3", isCorrect: false },
        { id: "d", text: "خيار 4", isCorrect: false },
      ],
    });
    const resTwoCorrect = questionSchema.safeParse(mcqTwoCorrect);
    expect(resTwoCorrect.success).toBe(false);
    if (!resTwoCorrect.success) {
      expect(
        resTwoCorrect.error.issues.some((i) =>
          i.message.includes("exactly 1 correct option"),
        ),
      ).toBe(true);
    }

    const mcqZeroCorrect = makeValidQuestion({
      type: "mcq",
      options: [
        { id: "a", text: "خيار 1", isCorrect: false },
        { id: "b", text: "خيار 2", isCorrect: false },
        { id: "c", text: "خيار 3", isCorrect: false },
        { id: "d", text: "خيار 4", isCorrect: false },
      ],
    });
    expect(questionSchema.safeParse(mcqZeroCorrect).success).toBe(false);
  });

  it("rejects questions whose sources come from the same normalized domain", () => {
    const sameDomain = makeValidQuestion({
      sources: [
        {
          url: "https://www.britannica.com/place/Libya",
          title: "Libya Overview",
          publisher: "Britannica",
          accessedAt: "2026-03-01",
          quote: "Libya became independent on December 24, 1951.",
        },
        {
          url: "https://britannica.com/biography/Idris-I",
          title: "Idris I King of Libya",
          publisher: "Britannica",
          accessedAt: "2026-03-01",
          quote: "Idris proclaimed the independence of Libya in December 1951.",
        },
      ],
    });
    const res = questionSchema.safeParse(sameDomain);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(
        res.error.issues.some((i) => i.message.includes("distinct domains")),
      ).toBe(true);
    }
  });

  it("rejects questions using more than 1 Wikipedia source across subdomains or root domain", () => {
    const twoWikis = makeValidQuestion({
      sources: [
        {
          url: "https://wikipedia.org/wiki/Libya",
          title: "Libya",
          publisher: "Wikipedia",
          accessedAt: "2026-03-01",
          quote: "Libya declared its independence on 24 December 1951.",
        },
        {
          url: "https://ar.wikipedia.org/wiki/ليبيا",
          title: "ليبيا",
          publisher: "ويكيبيديا",
          accessedAt: "2026-03-01",
          quote: "نالت ليبيا استقلالها في 24 ديسمبر عام 1951.",
        },
      ],
    });
    const res = questionSchema.safeParse(twoWikis);
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(
        res.error.issues.some((i) =>
          i.message.includes("Wikipedia may count as at most 1"),
        ),
      ).toBe(true);
    }
  });

  it("rejects malformed question IDs and unknown extra fields", () => {
    expect(
      questionSchema.safeParse(makeValidQuestion({ id: "BAD_ID" })).success,
    ).toBe(false);

    expect(
      questionSchema.safeParse({
        ...makeValidQuestion(),
        extraField: "not-allowed",
      }).success,
    ).toBe(false);
  });
});

describe("validateQuestionBatch", () => {
  it("reports schema errors cleanly when raw input fails parsing", () => {
    const report = validateQuestionBatch([{ invalid: true }]);
    expect(report.ok).toBe(false);
    expect(report.total).toBe(0);
    expect(report.errors.length).toBeGreaterThan(0);
    expect(report.tierCounts).toEqual({ 200: 0, 400: 0, 600: 0 });
  });

  it("detects duplicate question IDs and duplicate normalized prompts, and emits tier warnings when < 6 per tier", () => {
    const q1 = makeValidQuestion({
      id: "lib-history-0001",
      tier: 200,
      prompt: { text: "ما هي عاصمة ليبيا الحالية؟" },
    });
    const qDupIdAndPrompt = makeValidQuestion({
      id: "lib-history-0001",
      tier: 400,
      prompt: { text: "  ما هي   عاصمة ليبيا الحالية؟ " },
    });

    const report = validateQuestionBatch([q1, qDupIdAndPrompt]);
    expect(report.ok).toBe(false);
    expect(report.total).toBe(2);
    expect(
      report.errors.some((e) =>
        e.includes("Duplicate question ID: lib-history-0001"),
      ),
    ).toBe(true);
    expect(report.errors.some((e) => e.includes("Duplicate prompt text"))).toBe(
      true,
    );
    expect(report.warnings).toHaveLength(3);
  });

  it("returns ok=true with zero warnings when all 3 tiers have >= 6 unique valid questions (18+ total)", () => {
    const batch: TriviaQuestionInput[] = [];
    let seq = 1;
    for (const tier of [200, 400, 600] as const) {
      for (let i = 1; i <= 6; i += 1) {
        const padded = String(seq).padStart(4, "0");
        batch.push(
          makeValidQuestion({
            id: `lib-history-${padded}`,
            tier,
            prompt: {
              text: `سؤال تاريخي فريد رقم ${seq} لمستوى النقاط ${tier}؟`,
            },
          }),
        );
        seq += 1;
      }
    }

    const report = validateQuestionBatch(batch);
    expect(report.ok).toBe(true);
    expect(report.total).toBe(18);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.tierCounts).toEqual({ 200: 6, 400: 6, 600: 6 });
  });
});
