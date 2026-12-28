import { CATEGORY_IDS } from "@sjl/shared";
import { catalog } from "../game/samples";
export function CategoryOptions() {
  return CATEGORY_IDS.map((id) => (
    <option key={id} value={id}>
      {catalog.find((c) => c.id === id)?.nameAr ?? id}
    </option>
  ));
}
