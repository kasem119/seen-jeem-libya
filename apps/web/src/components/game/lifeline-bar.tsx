import { canUseLifeline } from "@sjl/game-engine";
import { LIFELINE_TYPES } from "@sjl/shared";
import type { Controls } from "@/hooks/use-match";
import { Button } from "../ui/button";
import { Badge, Num } from "../ui/badge";
import { ar } from "./copy-ar";
export function LifelineBar({ s, send }: Controls) {
  const l = s.activeCell?.activeLifeline;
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
