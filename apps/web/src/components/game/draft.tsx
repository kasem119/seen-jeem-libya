import { useEffect, useState } from "react";
import type {
  CatalogCategoriesData,
  MatchPoolData,
  CategorySummary,
} from "@sjl/shared";
import { type Controls, useMatch } from "@/hooks/use-match";
import { api } from "@/hooks/api";
import { cue } from "@/hooks/use-sfx";
import { catalog, demoPool } from "./samples";
import { CategoryCard } from "./category-card";
import { Button } from "../ui/button";
import { ar } from "./copy-ar";
export function Draft({ s, send }: Controls) {
  const { demo, playedQuestionIds, completeDraft } = useMatch();
  const [live, set] = useState<readonly CategorySummary[] | null>(null),
    [retry, refresh] = useState(0),
    [busy, loading] = useState(false),
    [failed, fail] = useState(false);
  useEffect(() => {
    if (demo) return;
    const ctrl = new AbortController();
    api<CatalogCategoriesData>(
      "/api/catalog/categories",
      "GET",
      undefined,
      ctrl.signal,
    )
      .then((data) => {
        if (!ctrl.signal.aborted) set(data.categories);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) set([]);
      });
    return () => ctrl.abort();
  }, [demo, retry]);
  const picks = s.draft.pickedCategoryIds;
  const categories = demo ? catalog : live;
  async function pick(categoryId: string) {
    if (busy) return;
    if (picks.length < 5) {
      send({ type: "PICK_CATEGORY", categoryId });
      return;
    }
    loading(true);
    try {
      const categoryIds = [...picks, categoryId];
      const pool = demo
        ? demoPool(categoryIds)
        : await api<MatchPoolData>("/api/match/pool", "POST", {
            categoryIds,
            playedQuestionIds,
            seed: s.matchId,
          });
      if (useMatch.getState().match?.matchId !== s.matchId) return;
      if (!completeDraft(categoryId, pool)) fail(true);
      else cue("select");
    } catch {
      fail(true);
    } finally {
      loading(false);
    }
  }
  if (!categories) return <p role="status">{ar.loading}</p>;
  if (
    failed ||
    categories.filter((c) => c.isPlayable).length < 6 ||
    picks.some((id) => !categories.some((c) => c.id === id && c.isPlayable))
  )
    return (
      <section className="panel">
        <p role="alert">{ar.fallback}</p>
        <div className="row">
          <Button
            variant="primary"
            onClick={() => {
              fail(false);
              useMatch.setState({ demo: true });
            }}
          >
            {ar.useDemo}
          </Button>
          <Button
            onClick={() => {
              fail(false);
              set(null);
              refresh(retry + 1);
            }}
          >
            {ar.retry}
          </Button>
        </div>
      </section>
    );
  return (
    <>
      {busy && <p role="status">{ar.loading}</p>}
      <div className="draft" inert={busy}>
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            order={picks.indexOf(category.id) + 1}
            pick={() => void pick(category.id)}
          />
        ))}
      </div>
    </>
  );
}
