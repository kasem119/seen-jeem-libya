"use client";
import { useState, useEffect } from "react";
import type { MediaAsset, CategorySummary } from "@sjl/shared";
import { adminRequest, useAdmin } from "@/components/admin/session";
import { labels as l } from "@/components/admin/labels";
import { Modal } from "@/components/ui/modal";
import { Cover } from "@/components/game/cover";
type Category = Pick<
  CategorySummary,
  "id" | "nameAr" | "descriptionAr" | "sortOrder" | "isActive"
> & { coverMediaId: string | null; coverMediaUrl?: string | null };
export default function Categories() {
  const owner = useAdmin().role === "owner";
  const [rows, set] = useState<Category[] | null>(null),
    [media, images] = useState<MediaAsset[]>([]),
    [form, open] = useState<Category | "new" | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [version, reload] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    Promise.all([
      adminRequest<{ categories: Category[] }>(
        "categories",
        "GET",
        undefined,
        c.signal,
      ),
      adminRequest<{ media: MediaAsset[] }>(
        "media",
        "GET",
        undefined,
        c.signal,
      ),
    ])
      .then(([a, b]) => {
        if (!c.signal.aborted) {
          set(a.categories);
          images(b.media);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail(l.error);
      });
    return () => c.abort();
  }, [version]);
  const current = form === "new" ? null : form;
  async function save(method: "POST" | "PATCH", body: Partial<Category>) {
    wait(true);
    fail("");
    try {
      await adminRequest("categories", method, body);
      open(null);
      reload((x) => x + 1);
    } catch {
      fail(l.error);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="headline">
        <h1>
          {l.categories} · {rows?.length}
        </h1>
        <button
          className="gold"
          disabled={!owner || !rows}
          onClick={() => open("new")}
        >
          {l.add}
        </button>
      </div>
      {!owner && <p>{l.ownerOnly}</p>}
      {error && !form && <p role="alert">{error}</p>}
      {!rows && !error && l.loading}
      <div className="cat-list">
        {rows?.map((c) => (
          <article key={c.id}>
            <Cover
              url={
                c.coverMediaUrl ??
                media.find((m) => m.id === c.coverMediaId)?.url ??
                null
              }
              alt={c.nameAr}
            />
            <div>
              <h2>{c.nameAr}</h2>
              <bdi dir="ltr">{c.id}</bdi>
              <p>{c.descriptionAr}</p>
            </div>
            <div className="tools">
              <span>
                {l.order} · {c.sortOrder}
              </span>
              <button disabled={!owner || busy} onClick={() => open(c)}>
                {l.edit}
              </button>
              <button
                aria-pressed={c.isActive}
                disabled={busy || !owner}
                onClick={() =>
                  save("PATCH", { id: c.id, isActive: !c.isActive })
                }
              >
                {c.isActive ? l.hide : l.publish}
              </button>
            </div>
          </article>
        ))}
      </div>
      {form && (
        <Modal
          title={l.category}
          close={() => {
            if (!busy) open(null);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                field = (k: string) => String(f.get(k) ?? "").trim();
              const id = field("id");
              if (!current && rows?.some((c) => c.id === id)) {
                fail(l.duplicate);
                return;
              }
              void save("POST", {
                id,
                nameAr: field("name"),
                descriptionAr: field("description"),
                sortOrder: Number(field("order")),
                coverMediaId: field("cover") || null,
                isActive: f.has("active"),
              });
            }}
          >
            <h2>{current ? l.edit : l.add}</h2>
            <label>
              {l.id}
              <input
                required
                readOnly={!!current}
                name="id"
                dir="ltr"
                minLength={2}
                maxLength={48}
                pattern={"[a-z0-9\\-]+"}
                defaultValue={current?.id}
              />
            </label>
            <label>
              {l.name}
              <input
                required
                minLength={2}
                maxLength={80}
                name="name"
                defaultValue={current?.nameAr}
              />
            </label>
            <label>
              {l.description}
              <textarea
                name="description"
                required
                minLength={4}
                maxLength={240}
                defaultValue={current?.descriptionAr}
              />
            </label>
            <label>
              {l.cover}
              <select name="cover" defaultValue={current?.coverMediaId ?? ""}>
                <option value="">—</option>
                {current?.coverMediaId &&
                  !media.some((m) => m.id === current.coverMediaId) && (
                    <option value={current.coverMediaId}>
                      {l.currentCover} · {current.coverMediaId}
                    </option>
                  )}
                {media.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.altAr} · {m.id}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {l.order}
              <input
                type="number"
                required
                min={0}
                max={999}
                name="order"
                defaultValue={current?.sortOrder ?? rows?.length}
              />
            </label>
            <label className="tools">
              <input
                type="checkbox"
                defaultChecked={current?.isActive ?? true}
                name="active"
              />
              {l.active}
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="tools">
              <button className="gold" disabled={busy}>
                {l.saveChanges}
              </button>
              <button
                disabled={busy}
                type="button"
                onClick={() => {
                  open(null);
                  fail("");
                }}
              >
                {l.cancel}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
