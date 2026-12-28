import { digits } from "../game/copy-ar";
export function Num({ n }: { n: number }) {
  return (
    <bdi className="tabular-nums" dir="ltr">
      {digits.format(n)}
    </bdi>
  );
}
export function Badge({
  children,
  color,
}: {
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <span className="pill" style={{ backgroundColor: color }}>
      {children}
    </span>
  );
}
