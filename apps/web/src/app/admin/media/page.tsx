"use client";
import { useState, useEffect } from "react";
import Image from "next/image";
import type { MediaAsset, AdminMediaUploadData } from "@sjl/shared";
import { adminRequest } from "@/components/admin/session";
import { ApiError } from "@/hooks/api";
import { labels as l } from "@/components/admin/labels";
import { CategoryOptions } from "@/components/admin/category-options";
export default function Media() {
  const [items, set] = useState<MediaAsset[] | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  useEffect(() => {
    const c = new AbortController();
    adminRequest<{ media: MediaAsset[] }>("media", "GET", undefined, c.signal)
      .then((data) => set(data.media))
      .catch(() => {
        if (!c.signal.aborted) fail(l.error);
      });
    return () => c.abort();
  }, []);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify(l.copied);
    } catch {
      fail(l.error);
    }
  }
  return (
    <>
      <h1>{l.media}</h1>
      <form
        className="filters"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form),
            file = f.get("file");
          notify("");
          fail("");
          if (!(file instanceof File) || !file.size || file.size > 2097152) {
            fail(l.large);
            return;
          }
          if (
            !["image/png", "image/jpeg", "image/webp", "image/avif"].includes(
              file.type,
            )
          ) {
            fail(l.format);
            return;
          }
          wait(true);
          try {
            const { media } = await adminRequest<AdminMediaUploadData>(
              "media",
              "POST",
              f,
            );
            set((old) => [media, ...(old ?? [])]);
            form.reset();
            notify(l.uploaded);
          } catch (err) {
            fail(
              err instanceof ApiError && err.status === 413
                ? l.large
                : err instanceof ApiError && err.status === 415
                  ? l.format
                  : l.error,
            );
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          {l.file}
          <input
            required
            type="file"
            name="file"
            accept="image/webp,image/jpeg,image/png,image/avif"
          />
        </label>
        <label>
          {l.category}
          <select required name="categoryId" defaultValue="">
            <CategoryOptions />
          </select>
        </label>
        <label>
          {l.id}
          <input name="questionId" dir="ltr" required defaultValue="cover" />
        </label>
        <label>
          {l.alt}
          <input name="altAr" minLength={3} maxLength={200} required />
        </label>
        <label>
          {l.credit}
          <input name="credit" />
        </label>
        <label>
          {l.license}
          <input name="license" />
        </label>
        <button className="gold" disabled={busy || !items}>
          {busy ? l.busy : l.upload}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <p role="status">{notice}</p>
      <div className="library">
        {items?.map((m) => (
          <article key={m.id}>
            <Image
              unoptimized
              width={500}
              height={300}
              src={m.url}
              alt={m.altAr}
            />
            <h3>{m.altAr}</h3>
            <bdi dir="ltr">{m.id}</bdi>
            <div className="tools">
              <button onClick={() => copy(m.id)}>{l.copyId}</button>
              <button
                onClick={() => copy(new URL(m.url, location.origin).href)}
              >
                {l.copyUrl}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
