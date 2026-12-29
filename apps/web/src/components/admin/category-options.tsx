import { useEffect, useState } from "react";
import { adminRequest } from "./session";
import { labels as l } from "./labels";

type Option = { id: string; nameAr: string };

export function CategoryOptions({
  selected = "",
  filter = false,
}: {
  selected?: string;
  filter?: boolean;
}) {
  const [items, setItems] = useState<Option[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const { categories } = await adminRequest<{ categories: Option[] }>(
          "categories",
          "GET",
          undefined,
          signal,
        );
        if (!signal.aborted) setItems(categories);
      } catch {
        if (!signal.aborted) setItems((previous) => previous ?? []);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => {
      controller.abort();
      window.removeEventListener("focus", load);
    };
  }, []);
  return (
    <>
      {!filter && (
        <option disabled value="">
          {!items
            ? l.loading
            : items.length
              ? l.chooseCategory
              : l.categoryError}
        </option>
      )}
      {filter && items?.length === 0 && (
        <option disabled>{l.categoryError}</option>
      )}
      {/* Keep the original option mounted while the list loads or refreshes. */}
      {selected && (
        <option value={selected}>
          {items?.find((c) => c.id === selected)?.nameAr ?? selected}
        </option>
      )}
      {items
        ?.filter((c) => c.id !== selected)
        .map(({ id, nameAr }) => (
          <option key={id} value={id}>
            {nameAr}
          </option>
        ))}
    </>
  );
}
