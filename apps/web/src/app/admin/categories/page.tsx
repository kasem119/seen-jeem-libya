"use client";
import { useEffect, useState } from "react";
import type { CatalogCategoriesData } from "@sjl/shared";
import { api } from "@/hooks/api";
import { labels as l } from "@/components/admin/labels";
export default function Categories() {
  const [data, set] = useState<CatalogCategoriesData | null>(null),
    [error, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    api<CatalogCategoriesData>(
      "/api/catalog/categories",
      "GET",
      undefined,
      ctrl.signal,
    )
      .then(set)
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, []);
  return (
    <>
      <h1>{l.categories}</h1>
      <p>{l.pending}</p>
      {error ? (
        <p role="alert">{l.error}</p>
      ) : !data ? (
        l.loading
      ) : !data.categories.length ? (
        l.noCategories
      ) : (
        <div className="library">
          {data.categories.map((c) => (
            <article key={c.id}>
              <h2>{c.nameAr}</h2>
              <bdi dir="ltr">{c.id}</bdi>
              <p>{c.descriptionAr}</p>
              <span className="seal">
                {c.isPlayable ? l.ready : l.waiting} · {c.approvedCounts.total}
              </span>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
