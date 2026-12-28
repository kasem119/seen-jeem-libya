import { other, type Controls } from "@/hooks/use-mock-match";
import { Button } from "../ui/button";
import { Num } from "../ui/badge";
import { ar, colors } from "./copy-ar";
export function AwardSheet({ s, send }: Controls) {
  const c = s.activeCell;
  if (!c) return null;
  return (
    <>
      <h3>{ar.award}</h3>
      <div className="row">
        {[s.activeTeam, other(s.activeTeam)].map((id) => {
          const t = s.teams[id];
          return (
            <Button
              variant="primary"
              key={id}
              style={{ background: colors[t.color] }}
              onClick={() => send({ type: "AWARD", to: id })}
            >
              <bdi>{t.name}</bdi> +<Num n={c.tier} />
              {id === s.activeTeam && c.activeLifeline === "double" && " × 2"}
            </Button>
          );
        })}
        <Button onClick={() => send({ type: "AWARD", to: "none" })}>
          {ar.none} <Num n={0} />
        </Button>
      </div>
    </>
  );
}
