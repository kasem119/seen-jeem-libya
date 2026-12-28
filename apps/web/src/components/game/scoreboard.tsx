import { useState, useEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import { TEAM_IDS, LIFELINE_TYPES, type MatchState } from "@sjl/shared";
import { Badge, Num } from "../ui/badge";
import { ar, colors } from "./copy-ar";
import { other } from "@/hooks/use-match";
function Score({ value, reduce }: { value: number; reduce: boolean }) {
  const os = useReducedMotion(),
    last = useRef(value),
    [n, set] = useState(value);
  useEffect(() => {
    const from = last.current;
    last.current = value;
    if (os || reduce) return;
    const animation = animate(from, value, {
      duration: 0.38,
      onUpdate: (v) => set(Math.round(v)),
    });
    return () => animation.stop();
  }, [value, reduce, os]);
  return (
    <strong className="score">
      <Num n={os || reduce ? value : n} />
    </strong>
  );
}
export function Scoreboard({ s }: { s: MatchState }) {
  const current =
    s.tieBreaker?.currentTeam ??
    (s.phase === "stealActive" ? other(s.activeTeam) : s.activeTeam);
  return (
    <header className="duo scores">
      {TEAM_IDS.map((id) => {
        const t = s.teams[id],
          color = colors[t.color];
        return (
          <section
            key={id}
            style={{ borderColor: current === id ? color : undefined }}
          >
            <div>
              <Badge color={color}>
                <bdi>{t.name}</bdi>
              </Badge>{" "}
              {id === current && <small>{ar.turn}</small>}
              <div className="chips">
                {LIFELINE_TYPES.map((k) => (
                  <span
                    key={k}
                    data-used={!t.lifelines[k]}
                    title={
                      ar[k] + " • " + (t.lifelines[k] ? ar.ready : ar.used)
                    }
                  >
                    {ar[k]}
                  </span>
                ))}
              </div>
            </div>
            <Score value={t.score} reduce={s.settings.reducedMotion} />
          </section>
        );
      })}
    </header>
  );
}
