import { useState } from "react";
import { validateQuestionBatch } from "@sjl/content-schema";
import { POINT_TIERS, type PointTier } from "@sjl/shared";
import { Modal } from "../ui/modal";
import { labels as l } from "./labels";
import { adminRequest } from "./session";
type Report = {
  importedCount: number;
  tierCounts: Record<PointTier, number>;
  warnings: string[];
};
export function BulkImport({
  close,
  done,
}: {
  close: () => void;
  done: () => void;
}) {
  const [raw, set] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [report, finish] = useState<Report | null>(null);
  async function submit() {
    fail("");
    let input: unknown;
    try {
      input = JSON.parse(raw);
    } catch {
      fail(l.jsonError);
      return;
    }
    const items =
      input && typeof input === "object" && "questions" in input
        ? input.questions
        : input;
    if (!Array.isArray(items) || !items.length) {
      fail(l.jsonError);
      return;
    }
    const result = validateQuestionBatch(items);
    if (!result.ok) {
      fail(result.errors.join(" • "));
      return;
    }
    wait(true);
    try {
      finish(await adminRequest<Report>("questions/import", "POST", items));
      done();
    } catch {
      fail(l.error);
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      title={l.bulk}
      close={() => {
        if (!busy) close();
      }}
    >
      <h2>{l.bulk}</h2>
      {report ? (
        <div role="status">
          <p>
            {l.imported} · {report.importedCount}
          </p>
          <div className="tools">
            {POINT_TIERS.map((t) => (
              <span key={t} className="seal">
                {t} {l.tier} · {report.tierCounts[t]}
              </span>
            ))}
          </div>
          {report.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      ) : (
        <>
          <label>
            {l.paste}
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file)
                  try {
                    set(await file.text());
                  } catch {
                    fail(l.jsonError);
                  }
              }}
            />
            <textarea
              rows={9}
              dir="ltr"
              disabled={busy}
              value={raw}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          {error && <p role="alert">{error}</p>}
        </>
      )}
      <div className="tools">
        {!report && (
          <button
            className="gold"
            disabled={busy || !raw.trim()}
            onClick={submit}
          >
            {busy ? l.busy : l.bulk}
          </button>
        )}
        <button disabled={busy} onClick={close}>
          {l.close}
        </button>
      </div>
    </Modal>
  );
}
