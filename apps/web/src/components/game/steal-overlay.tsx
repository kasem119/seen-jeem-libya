import { ar } from "./copy-ar";
import { Button } from "../ui/button";
export function StealOverlay({
  name,
  reveal,
}: {
  name: string;
  reveal: () => void;
}) {
  return (
    <div className="row">
      <h2>
        {ar.steal} • <bdi>{name}</bdi>
      </h2>
      <Button onClick={reveal}>{ar.skip}</Button>
    </div>
  );
}
