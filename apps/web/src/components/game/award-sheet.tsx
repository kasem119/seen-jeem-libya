import { other, type Controls } from "@/hooks/use-match";
import { Button } from "../ui/button";
import { Num } from "../ui/badge";
import { ar, colors } from "./copy-ar";
export function AwardSheet({ s, send }: Controls) {
  const c = s.activeCell;
  if (!c) return null;
  const owner = s.teams[s.activeTeam],
    opponent = other(s.activeTeam),
    rival = s.teams[opponent],
    doubled = c.activeLifeline === "double";
  return (
    <>
      <h3>{ar.award}</h3>
      <p>
        {ar.host} (<bdi>{owner.name}</bdi>) — {ar.choose}
      </p>
      <div className="awards">
        <Button
          variant="primary"
          style={{ background: colors[owner.color] }}
          onClick={() => send({ type: "AWARD", to: s.activeTeam })}
        >
          <span>
            {ar.win} — <bdi>{owner.name}</bdi> ({doubled && ar.boost + " "}
            <bdi dir="ltr">
              +<Num n={doubled ? c.tier * 2 : c.tier} />
            </bdi>
            )
          </span>
        </Button>
        {s.settings.stealEnabled && (
          <Button
            style={{
              borderColor: colors[rival.color],
              color: colors[rival.color],
            }}
            onClick={() => send({ type: "AWARD", to: opponent })}
          >
            <span>
              {ar.stolen} — <bdi>{rival.name}</bdi> (
              <bdi dir="ltr">
                +<Num n={c.tier} />
              </bdi>
              ){doubled && <small className="block">{ar.base}</small>}
            </span>
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={() => send({ type: "AWARD", to: "none" })}
        >
          <span>
            ❌ {ar.none} (<Num n={0} /> {ar.points})
          </span>
        </Button>
      </div>
    </>
  );
}
