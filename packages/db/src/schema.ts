import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const packs = sqliteTable("packs", {
  id: text("id").primaryKey(),
  nameAr: text("name_ar").notNull(),
  isFree: integer("is_free", { mode: "boolean" }).notNull().default(true),
  priceMinor: integer("price_minor").notNull().default(0),
  currency: text("currency").notNull().default("LYD"),
  status: text("status").notNull().default("active"),
});

export const media = sqliteTable("media", {
  id: text("id").primaryKey(),
  r2Key: text("r2_key").notNull().unique(),
  mimeType: text("mime_type").notNull(),
  byteSize: integer("byte_size").notNull(),
  altAr: text("alt_ar").notNull(),
  credit: text("credit"),
  license: text("license"),
  createdAt: text("created_at").notNull(),
});

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  packId: text("pack_id")
    .notNull()
    .references(() => packs.id),
  nameAr: text("name_ar").notNull(),
  descriptionAr: text("description_ar").notNull(),
  coverMediaId: text("cover_media_id").references(() => media.id),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
});

export const adminUsers = sqliteTable("admin_users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(), // "owner" | "editor"
  createdAt: text("created_at").notNull(),
  lastLoginAt: text("last_login_at"),
});

export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => categories.id),
  tier: integer("tier").notNull(), // 200 | 400 | 600
  type: text("type").notNull().default("open"), // "open" | "mcq"
  promptText: text("prompt_text").notNull(),
  mediaId: text("media_id").references(() => media.id),
  answerText: text("answer_text").notNull(),
  acceptableJson: text("acceptable_json").notNull().default("[]"),
  explanation: text("explanation"),
  optionsJson: text("options_json"),
  language: text("language").notNull().default("ar-MSA"),
  difficultyRationale: text("difficulty_rationale"),
  tagsJson: text("tags_json").notNull().default("[]"),
  timeSensitive: integer("time_sensitive", { mode: "boolean" })
    .notNull()
    .default(false),
  asOf: text("as_of"),
  status: text("status").notNull().default("pending_review"),
  verifiedBy: text("verified_by"),
  verifiedAt: text("verified_at"),
  createdBy: text("created_by"),
  reviewedBy: text("reviewed_by").references(() => adminUsers.id),
  createdAt: text("created_at").notNull(),
});

export const questionSources = sqliteTable("question_sources", {
  id: text("id").primaryKey(),
  questionId: text("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  domain: text("domain").notNull(),
  title: text("title").notNull(),
  publisher: text("publisher"),
  accessedAt: text("accessed_at").notNull(),
  quote: text("quote"),
});

export const adminAuditLog = sqliteTable("admin_audit_log", {
  id: text("id").primaryKey(),
  adminUserId: text("admin_user_id")
    .notNull()
    .references(() => adminUsers.id),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  diffSummary: text("diff_summary").notNull(),
  createdAt: text("created_at").notNull(),
});
