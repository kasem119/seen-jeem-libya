import { z } from "zod";

export const CATEGORY_IDS = [
  "lib-history",
  "lib-geography",
  "football",
  "lib-proverbs",
  "lib-cuisine",
  "art-nostalgia",
  "general",
  "islamic",
  "science-tech",
  "landmarks-pictures",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const launchCategoryIdSchema = z.enum(CATEGORY_IDS);

export const categoryIdSchema = z
  .string()
  .min(2)
  .max(48)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Category ID must be a lowercase kebab-case slug (2-48 characters).",
  );

export const questionMediaSchema = z
  .object({
    kind: z.literal("image"),
    r2Key: z.string().min(1).optional(),
    localPath: z.string().min(1).optional(),
    alt: z.string().min(3).max(200),
    credit: z.string().min(2),
    license: z.string().min(2),
  })
  .strict()
  .refine((val) => Boolean(val.r2Key || val.localPath), {
    message: "Media must provide either r2Key or localPath.",
  });

export const questionSourceSchema = z
  .object({
    url: z.string().url(),
    title: z.string().min(2),
    publisher: z.string().min(2),
    accessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    quote: z.string().min(5).max(500),
  })
  .strict();

export const questionOptionSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    isCorrect: z.boolean(),
  })
  .strict();

export const questionVerificationSchema = z
  .object({
    verifiedBy: z.string().min(2),
    verifiedAt: z.string().datetime(),
    notes: z.string(),
  })
  .strict();

export const questionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+-[0-9]{4}$/),
    categoryId: categoryIdSchema,
    tier: z.union([z.literal(200), z.literal(400), z.literal(600)]),
    type: z.enum(["open", "mcq"]),
    prompt: z
      .object({
        text: z.string().min(5).max(140),
        media: questionMediaSchema.optional(),
      })
      .strict(),
    answer: z
      .object({
        text: z.string().min(1).max(120),
        acceptable: z.array(z.string().min(1)).optional(),
        explanation: z.string().max(300).optional(),
      })
      .strict(),
    options: z.array(questionOptionSchema).length(4).optional(),
    language: z.enum(["msa", "ly-dialect"]),
    difficultyRationale: z.string().min(10).max(300),
    tags: z.array(z.string().min(1)).optional(),
    timeSensitive: z.boolean().default(false),
    asOf: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    sources: z.array(questionSourceSchema).min(2),
    verification: questionVerificationSchema.optional(),
    status: z.enum([
      "draft",
      "pending_review",
      "approved",
      "rejected",
      "retired",
    ]),
    createdBy: z.string().min(2),
    reviewedBy: z.string().min(2).optional(),
    createdAt: z.string().datetime(),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (q.type === "mcq") {
      if (!q.options) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "MCQ questions require 4 options.",
          path: ["options"],
        });
      } else {
        const correctCount = q.options.filter((o) => o.isCorrect).length;
        if (correctCount !== 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "MCQ questions must have exactly 1 correct option.",
            path: ["options"],
          });
        }
      }
    }

    const domains = new Set<string>();
    let wikipediaCount = 0;
    for (const source of q.sources) {
      const host = normalizeDomain(source.url);
      domains.add(host);
      if (host === "wikipedia.org" || host.endsWith(".wikipedia.org")) {
        wikipediaCount += 1;
      }
    }
    if (domains.size < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Question must have at least 2 sources from distinct domains.",
        path: ["sources"],
      });
    }
    if (wikipediaCount > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wikipedia may count as at most 1 of the required sources.",
        path: ["sources"],
      });
    }
  });

export type TriviaQuestionInput = z.infer<typeof questionSchema>;

export const questionBatchSchema = z.array(questionSchema);

export function normalizeDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url.toLowerCase();
  }
}

export interface BatchValidationReport {
  readonly ok: boolean;
  readonly total: number;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly tierCounts: Readonly<Record<200 | 400 | 600, number>>;
}

export function validateQuestionBatch(raw: unknown): BatchValidationReport {
  const parsed = questionBatchSchema.safeParse(raw);
  const errors: string[] = [];
  const warnings: string[] = [];
  const tierCounts: Record<200 | 400 | 600, number> = {
    200: 0,
    400: 0,
    600: 0,
  };

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join(".")}: ${issue.message}`);
    }
    return { ok: false, total: 0, errors, warnings, tierCounts };
  }

  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();

  for (const q of parsed.data) {
    if (seenIds.has(q.id)) {
      errors.push(`Duplicate question ID: ${q.id}`);
    }
    seenIds.add(q.id);

    const normalizedPrompt = q.prompt.text.replace(/\s+/g, " ").trim();
    if (seenPrompts.has(normalizedPrompt)) {
      errors.push(`Duplicate prompt text on ${q.id}`);
    }
    seenPrompts.add(normalizedPrompt);

    tierCounts[q.tier] += 1;
  }

  for (const tier of [200, 400, 600] as const) {
    if (tierCounts[tier] < 6) {
      warnings.push(
        `Tier ${tier} has ${tierCounts[tier]} questions (recommended minimum: 6).`,
      );
    }
  }

  return {
    ok: errors.length === 0,
    total: parsed.data.length,
    errors,
    warnings,
    tierCounts,
  };
}
