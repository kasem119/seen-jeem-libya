import { useState, type FormEvent } from "react";
import {
  POINT_TIERS,
  type AdminQuestionRecord,
  type QuestionReviewStatus,
} from "@sjl/shared";
import { questionSchema } from "@sjl/content-schema";
import { Modal } from "../ui/modal";
import { adminRequest, useAdmin } from "./session";
import { labels as l, statusLabels } from "./labels";
import { CategoryOptions } from "./category-options";
export type Row = Omit<AdminQuestionRecord, "status"> & {
  status: QuestionReviewStatus;
  altAnswers?: readonly string[];
  mediaId?: string | null;
};
export function QuestionForm({
  original,
  close,
  saved,
}: {
  original: Row | null;
  close: () => void;
  saved: (status: QuestionReviewStatus) => void;
}) {
  const count = Math.max(2, original?.sources?.length ?? 0);
  const indices = Array.from({ length: count }, (_, i) => i + 1);
  const user = useAdmin(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const needsReview = user.role === "editor" && original?.status === "approved";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const field = (key: string) => String(f.get(key) ?? "").trim();
    const split = (key: string) =>
      field(key)
        .split(/[,،]/)
        .map((s) => s.trim())
        .filter(Boolean);
    const sources = indices.map((n) => ({
      url: field("url" + n),
      title: field("title" + n),
      publisher: field("publisher" + n),
      accessedAt: field("date" + n),
      quote: field("quote" + n),
    }));
    const parsed = questionSchema.safeParse({
      id: original?.id ?? field("id"),
      categoryId: field("category"),
      tier: Number(field("tier")),
      type: "open",
      language:
        original?.language === "ar-LY"
          ? "ly-dialect"
          : original
            ? "msa"
            : field("language"),
      prompt: { text: field("prompt") },
      answer: {
        text: field("answer"),
        acceptable: split("acceptable"),
        explanation: field("explanation"),
      },
      difficultyRationale: original?.difficultyRationale ?? field("reason"),
      tags: split("tags"),
      sources,
      status: original?.status ?? field("status"),
      createdBy: user.email,
      createdAt: new Date().toISOString(),
    });
    if (!parsed.success || sources.some((s) => !/^https?:\/\//i.test(s.url))) {
      fail(l.validation);
      return;
    }
    wait(true);
    fail("");
    try {
      if (original) {
        const q = parsed.data;
        await adminRequest(
          "questions/" + encodeURIComponent(original.id),
          "PATCH",
          {
            categoryId: q.categoryId,
            tier: q.tier,
            promptText: q.prompt.text,
            answerText: q.answer.text,
            altAnswers: q.answer.acceptable,
            explanation: q.answer.explanation || null,
            tags: q.tags,
            mediaId: field("mediaId") || null,
            sources: q.sources,
          },
        );
        saved(needsReview ? "pending_review" : original.status);
        return;
      }
      const result = await adminRequest<{ status: QuestionReviewStatus }>(
        "questions",
        "POST",
        parsed.data,
      );
      saved(result.status);
    } catch {
      wait(false);
      fail(l.error);
    }
  }
  return (
    <Modal
      title={original ? l.edit : l.new}
      close={() => {
        if (!busy) close();
      }}
    >
      <form onSubmit={submit}>
        <h2>{original ? l.edit : l.new}</h2>
        {needsReview && <p role="note">{l.reapproval}</p>}
        {original && (
          <p>
            {l.id} <bdi dir="ltr">{original.id}</bdi>
          </p>
        )}
        <div className="filters">
          <label>
            {l.category}
            <select
              required
              name="category"
              defaultValue={original?.categoryId ?? ""}
            >
              <CategoryOptions selected={original?.categoryId ?? ""} />
            </select>
          </label>
          <label>
            {l.tier}
            <select name="tier" defaultValue={original?.tier}>
              {POINT_TIERS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            {l.language}
            <select
              name="language"
              disabled={!!original}
              defaultValue={
                original?.language === "ar-LY" ? "ly-dialect" : "msa"
              }
            >
              <option value="msa">{l.msa}</option>
              <option value="ly-dialect">{l.libyan}</option>
            </select>
          </label>
        </div>
        {original ? (
          <label>
            {l.mediaId}
            <input
              name="mediaId"
              dir="ltr"
              defaultValue={original.mediaId ?? ""}
            />
          </label>
        ) : (
          <label>
            {l.id}
            <input
              required
              dir="ltr"
              name="id"
              pattern={"[a-z0-9\\-]+-[0-9]{4}"}
              placeholder="lib-history-0001"
            />
          </label>
        )}
        <label>
          {l.prompt}
          <textarea
            name="prompt"
            defaultValue={original?.promptText}
            required
            minLength={5}
            maxLength={140}
          />
        </label>
        <label>
          {l.answer}
          <input
            required
            name="answer"
            defaultValue={original?.answerText}
            maxLength={120}
          />
        </label>
        <label>
          {l.acceptable}
          <input
            name="acceptable"
            defaultValue={(
              original?.altAnswers ?? original?.acceptableAnswers
            )?.join(", ")}
            placeholder={l.split}
          />
        </label>
        <label>
          {l.explanation}
          <textarea
            name="explanation"
            defaultValue={original?.explanation ?? ""}
            maxLength={300}
          />
        </label>
        {!original && (
          <label>
            {l.reason}
            <textarea
              required
              name="reason"

              minLength={10}
              maxLength={300}
            />
          </label>
        )}
        <label>
          {l.tags}
          <input
            name="tags"
            defaultValue={original?.tags?.join(", ")}
            placeholder={l.split}
          />
        </label>
        {indices.map((i) => (
          <fieldset key={i}>
            <legend>
              {l.source} {i}
            </legend>
            <label>
              {l.link}
              <input
                type="url"
                dir="ltr"
                name={"url" + i}
                defaultValue={original?.sources?.[i - 1]?.url ?? ""}
                required
              />
            </label>
            <label>
              {l.title}
              <input
                name={"title" + i}
                defaultValue={original?.sources?.[i - 1]?.title ?? ""}
                minLength={2}
                required
              />
            </label>
            <div className="filters">
              <label>
                {l.publisher}
                <input
                  name={"publisher" + i}
                  defaultValue={original?.sources?.[i - 1]?.publisher ?? ""}
                  minLength={2}
                  required
                />
              </label>
              <label>
                {l.date}
                <input
                  dir="ltr"
                  type="date"
                  name={"date" + i}
                  defaultValue={original?.sources?.[i - 1]?.accessedAt ?? ""}
                  required
                />
              </label>
            </div>
            <label>
              {l.quote}
              <textarea
                required
                minLength={5}
                maxLength={500}
                name={"quote" + i}
                defaultValue={original?.sources?.[i - 1]?.quote ?? ""}
              />
            </label>
          </fieldset>
        ))}
        {!original && (
          <label>
            {l.status}
            <select name="status" defaultValue="pending_review">
              <option value="pending_review">
                {statusLabels.pending_review}
              </option>
              <option value="draft">{statusLabels.draft}</option>
              {!original && user.role === "owner" && (
                <option value="approved">{statusLabels.approved}</option>
              )}
            </select>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          <button disabled={busy} className="gold">
            {busy ? l.busy : l.save}
          </button>
          <button type="button" disabled={busy} onClick={close}>
            {l.cancel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
