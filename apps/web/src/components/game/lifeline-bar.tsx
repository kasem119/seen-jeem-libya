import { canUseLifeline } from "@sjl/game-engine";
import { LIFELINE_TYPES } from "@sjl/shared";
import type { Controls } from "@/hooks/use-match";
import { Button } from "../ui/button";
import { Badge, Num } from "../ui/badge";
import { ar } from "./copy-ar";
export function LifelineBar({ s, send }: Controls) {
  const l = s.activeCell?.activeLifeline;
  if (s.phase === "cellSelected" && s.activeCell) {
    const selected = l === "double",
      available = canUseLifeline(s, "double"),
      points = s.activeCell.tier;
    return (
      <div className="my-4">
        <Button
          className="boost"
          aria-pressed={selected}
          disabled={selected || !available}
          onClick={() => send({ type: "USE_LIFELINE", lifeline: "double" })}
        >
          <span>
            {ar.double} (<Num n={points} /> ← <Num n={points * 2} /> {ar.points}
            ) {selected ? "✓ " + ar.activated : !available ? ar.spent : ""}
          </span>
        </Button>
        <p className="mt-2">{ar.doubleHint}</p>
      </div>
    );
  }
  return (
    <div className="row">
      {l ? (
        <Badge>
          {ar[l]}{" "}
          {s.activeCell?.attemptsAllowed === 2 ? (
            <>
              <Num n={2} /> {ar.attempts}
            </>
          ) : l === "callFriend" ? (
            <>
              +<Num n={s.settings.callFriendBonusSeconds} />
            </>
          ) : (
            "×2"
          )}
        </Badge>
      ) : (
        LIFELINE_TYPES.filter(
          (k) =>
            s.phase === (k === "double" ? "cellSelected" : "questionActive"),
        ).map((k) => (
          <Button
            key={k}
            disabled={!canUseLifeline(s, k)}
            onClick={() => send({ type: "USE_LIFELINE", lifeline: k })}
          >
            {ar[k]}
          </Button>
        ))
      )}
    </div>
  );
}
