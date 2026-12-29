import type { CategorySummary } from "@sjl/shared";
import { ar } from "./copy-ar";
import { Badge, Num } from "../ui/badge";
import { Cover } from "./cover";
export function CategoryCard({
  category: c,
  order,
  pick,
}: {
  category: CategorySummary;
  order: number;
  pick: () => void;
}) {
  return (
    <button
      className="panel category"
      disabled={!c.isPlayable || order > 0}
      aria-pressed={order > 0}
      onClick={pick}
    >
      <Cover url={c.coverMediaUrl} alt={c.coverAltAr ?? c.nameAr} />
      <h3>{c.nameAr}</h3>
      <p>{c.descriptionAr}</p>
      {order ? (
        <Badge>
          ✓ <Num n={order} />
        </Badge>
      ) : (
        <small>
          <Num n={c.approvedCounts.total} /> {ar.questions}
        </small>
      )}
    </button>
  );
}
