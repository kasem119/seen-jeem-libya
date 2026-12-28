"use client";
import { useState, useEffect } from "react";
import {
  POINT_TIERS,
  type AdminQuestionRecord,
  type QuestionStatus,
  type AdminQuestionsListData,
} from "@sjl/shared";
import { useAdmin, adminRequest } from "./session";
import { actions, statusLabels, labels as l } from "./labels";
import { QuestionForm } from "./question-form";
import { CategoryOptions } from "./category-options";

type Row = AdminQuestionRecord & { tagsJson?: string; acceptableJson?: string };
function list(values: readonly string[] | undefined, json?: string) {
  try {
    const items: unknown = values ?? JSON.parse(json ?? "[]");
    return Array.isArray(items)
      ? items.filter((v) => typeof v === "string").join("، ")
      : "";
  } catch {
    return "";
  }
}
export function ReviewQueue() {
  const [category, filter] = useState(""),
    [status, select] = useState("pending_review"),
    [tier, level] = useState(""),
    [visible, show] = useState<false | true | Row>(false),
    [version, reload] = useState(0),
    [notice, notify] = useState("");
  const params = new URLSearchParams();
  if (category) params.set("categoryId", category);
  if (status) params.set("status", status === "rejected" ? "draft" : status);
  function refresh(message: string) {
    notify(message);
    reload((x) => x + 1);
  }
  return (
    <>
      <div className="headline">
        <h1>{l.questions}</h1>
        <button className="gold" onClick={() => show(true)}>
          ＋ {l.new}
        </button>
      </div>
      <div className="filters">
        <label>
          {l.category}
          <select value={category} onChange={(e) => filter(e.target.value)}>
            <option value="">{l.all}</option>
            <CategoryOptions />
          </select>
        </label>
        <label>
          {l.status}
          <select value={status} onChange={(e) => select(e.target.value)}>
            <option value="">{l.all}</option>
            <option value="rejected">{l.rejected}</option>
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
        rejected={status === "rejected"}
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
  rejected,
  edit,
  query,
  tier,
  refresh,
}: {
  query: string;
  rejected: boolean;
  edit: (row: Row) => void;
  tier: string;
  refresh: (message: string) => void;
}) {
  const { role, id: userId } = useAdmin();
  const storageKey = "sjl-rejected-" + userId;
  const [marked] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem(storageKey) ?? "[]"),
  );
  const [rows, set] = useState<readonly Row[] | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    adminRequest<AdminQuestionsListData>(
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
  async function change(id: string, status: QuestionStatus, reject = false) {
    wait(true);
    fail(false);
    try {
      await adminRequest(
        "questions/" + encodeURIComponent(id) + "/status",
        "PATCH",
        { status },
      );
      localStorage.setItem(
        storageKey,
        JSON.stringify(
          reject
            ? [...new Set([...marked, id])]
            : marked.filter((k) => k !== id),
        ),
      );
      refresh(reject ? l.rejectedNotice : l.updated);
    } catch {
      fail(true);
      wait(false);
    }
  }
  const filtered = rows?.filter(
    (q) =>
      (!tier || q.tier === Number(tier)) &&
      (!rejected || marked.includes(q.id)),
  );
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
                    [l.acceptable, list(q.acceptableAnswers, q.acceptableJson)],
                    [l.explanation, q.explanation],
                    [l.reason, q.difficultyRationale],
                    [l.tags, list(q.tags, q.tagsJson)],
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
                  <button
                    onClick={() =>
                      edit({
                        ...q,
                        acceptableAnswers: list(
                          q.acceptableAnswers,
                          q.acceptableJson,
                        ).split("، "),
                        tags: list(q.tags, q.tagsJson).split("، "),
                      })
                    }
                  >
                    {l.edit}
                  </button>
                  {q.status === "pending_review" && (
                    <button
                      disabled={busy || role !== "owner"}
                      onClick={() => change(q.id, "draft", true)}
                    >
                      {l.reject}
                    </button>
                  )}
                  {(Object.keys(actions) as QuestionStatus[]).map((status) => {
                    const locked =
                      role !== "owner" &&
                      (status === "approved" || status === "retired");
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
                  })}
                </div>
              </div>
            </details>
          ))}
        </>
      )}
    </>
  );
}
