"use client";
import { useState, useEffect } from "react";
import { POINT_TIERS, type QuestionReviewStatus } from "@sjl/shared";
import { useAdmin, adminRequest } from "./session";
import { actions, statusLabels, labels as l } from "./labels";
import { QuestionForm } from "./question-form";
import { CategoryOptions } from "./category-options";

import { BulkImport } from "./bulk-import";
import type { Row } from "./question-form";
export function ReviewQueue() {
  const [bulk, importing] = useState(false),
    [category, filter] = useState(""),
    [status, select] = useState("pending_review"),
    [tier, level] = useState(""),
    [visible, show] = useState<false | true | Row>(false),
    [version, reload] = useState(0),
    [notice, notify] = useState("");
  const params = new URLSearchParams();
  if (category) params.set("categoryId", category);
  if (status) params.set("status", status);
  function refresh(message: string) {
    notify(message);
    reload((x) => x + 1);
  }
  return (
    <>
      <div className="headline">
        <h1>{l.questions}</h1>
        <div className="tools">
          <button onClick={() => importing(true)}>{l.bulk}</button>
          <button className="gold" onClick={() => show(true)}>
            ＋ {l.new}
          </button>
        </div>
      </div>
      {bulk && (
        <BulkImport
          close={() => importing(false)}
          done={() => {
            filter("");
            level("");
            select("pending_review");
            refresh(l.imported);
          }}
        />
      )}
      <div className="filters">
        <label>
          {l.category}
          <select value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">{l.all}</option>
            <CategoryOptions selected={category} filter />
          </select>
        </label>
        <label>
          {l.status}
          <select value={status} onChange={(e) => select(e.target.value)}>
            <option value="">{l.all}</option>

            {Object.entries(statusLabels).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {l.tier}
          <select value={tier} onChange={(e) => level(e.target.value)}>
            <option value="">{l.all}</option>
            {POINT_TIERS.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <p role="status">{notice}</p>
      <Rows
        key={params.toString() + ":" + version}
        query={params.toString()}

        edit={show}
        tier={tier}
        refresh={refresh}
      />
      {visible && (
        <QuestionForm
          original={visible === true ? null : visible}
          close={() => show(false)}
          saved={(state) => {
            show(false);
            select(state);
            filter("");
            level("");
            refresh(l.created);
          }}
        />
      )}
    </>
  );
}
function Rows({
  edit,
  query,
  tier,
  refresh,
}: {
  query: string;

  edit: (row: Row) => void;
  tier: string;
  refresh: (message: string) => void;
}) {
  const { role } = useAdmin();
  const [rows, set] = useState<readonly Row[] | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    adminRequest<{ questions: Row[] }>(
      "questions?" + query,
      "GET",
      undefined,
      ctrl.signal,
    )
      .then((data) => {
        if (!ctrl.signal.aborted) set(data.questions);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [query]);
  async function change(id: string, status: QuestionReviewStatus) {
    wait(true);
    fail(false);
    try {
      await adminRequest(
        "questions/" + encodeURIComponent(id) + "/status",
        "PATCH",
        { status },
      );
      refresh(l.updated);
    } catch {
      fail(true);
      wait(false);
    }
  }
  const filtered = rows?.filter((q) => !tier || q.tier === Number(tier));
  return (
    <>
      {error && (
        <p role="alert">
          {l.error} <button onClick={() => refresh("")}>{l.retry}</button>
        </p>
      )}
      {!filtered ? (
        !error && l.loading
      ) : !filtered.length ? (
        <article>{l.empty}</article>
      ) : (
        <>
          <p>
            {l.count} · {filtered.length}
          </p>
          {filtered.map((q) => (
            <details key={q.id}>
              <summary>
                <span className="seal" data-status={q.status}>
                  {statusLabels[q.status]}
                </span>{" "}
                <strong>{q.promptText}</strong> <bdi dir="ltr">{q.tier}</bdi>
              </summary>
              <div className="details">
                <div className="tools">
                  <bdi dir="ltr">{q.id}</bdi>
                  <bdi dir="ltr">{q.categoryId}</bdi>
                  <time dir="ltr">{q.createdAt}</time>
                </div>
                <dl>
                  {[
                    [l.answer, q.answerText],
                    [
                      l.acceptable,
                      (q.altAnswers ?? q.acceptableAnswers).join("، "),
                    ],
                    [l.explanation, q.explanation],
                    [l.reason, q.difficultyRationale],
                    [l.tags, q.tags.join("، ")],
                  ].map(([key, value]) =>
                    value ? (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ) : null,
                  )}
                </dl>
                <h3>{l.sources}</h3>
                {q.sources?.length ? (
                  q.sources.map((source) => (
                    <article key={source.id ?? source.url}>
                      <strong>{source.title}</strong> · {source.publisher}{" "}
                      <time dir="ltr">{source.accessedAt}</time>
                      <p>{source.quote}</p>
                      <bdi dir="ltr">{source.domain}</bdi>
                      <br />
                      {/^https?:\/\//i.test(source.url) && (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          dir="ltr"
                        >
                          {source.url}
                        </a>
                      )}
                    </article>
                  ))
                ) : (
                  <p>{l.noSources}</p>
                )}
                {role !== "owner" && <p>{l.only}</p>}
                <div className="tools">
                  {role === "editor" && q.status === "approved" && (
                    <p>{l.reapproval}</p>
                  )}
                  <button onClick={() => edit(q)}>{l.edit}</button>
                  {(Object.keys(actions) as QuestionReviewStatus[]).map(
                    (status) => {
                      const locked =
                        role !== "owner" &&
                        (status === "approved" ||
                          status === "rejected" ||
                          status === "retired");
                      return (
                        <button
                          key={status}
                          className={status === "approved" ? "gold" : ""}
                          disabled={locked || busy || status === q.status}
                          title={locked ? l.only : undefined}
                          onClick={() => change(q.id, status)}
                        >
                          {actions[status]}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            </details>
          ))}
        </>
      )}
    </>
  );
}
