import { Cover } from "./cover";
import type { Controls } from "@/hooks/use-match";
import { motion } from "motion/react";
import { Num } from "../ui/badge";
import { colors, ar } from "./copy-ar";
export function GameBoard({ s, send }: Controls) {
  return (
    <div
      className="board"
      onKeyDown={(e) => {
        if (!(e.target instanceof HTMLButtonElement)) return;
        const delta: Record<string, number> = {
          ArrowLeft: 6,
          ArrowRight: -6,
          ArrowDown: 1,
          ArrowUp: -1,
        };
        const d = delta[e.key];
        if (!d) return;
        e.preventDefault();
        const buttons = Array.from(e.currentTarget.querySelectorAll("button"));
        let i = buttons.indexOf(e.target);
        for (let j = 0; j < (Math.abs(d) === 6 ? 5 : 35); j++) {
          i = (i + d + 36) % 36;
          const target = buttons[i];
          if (target && !target.disabled) {
            target.focus();
            break;
          }
        }
      }}
    >
      {s.board.map((col) => (
        <section key={col.categoryId}>
          <h3>
            <Cover url={col.coverMediaUrl} alt="" />
            <span>{col.nameAr}</span>
          </h3>
          {col.cells.map((x) => {
            const team =
              x.awardedTo && x.awardedTo !== "none"
                ? s.teams[x.awardedTo]
                : null;
            return (
              <motion.button
                key={x.cellId}
                whileTap={{ scale: 0.95 }}
                className="tile"
                data-tier={x.tier}
                disabled={x.isPlayed}
                aria-label={
                  col.nameAr +
                  " " +
                  x.tier +
                  " " +
                  ar.points +
                  " · " +
                  (x.slotIndex + 1)
                }
                style={
                  team
                    ? {
                        color: colors[team.color],
                        borderColor: colors[team.color],
                      }
                    : {}
                }
                onClick={() => send({ type: "SELECT_CELL", cellId: x.cellId })}
              >
                {x.isPlayed ? (
                  <small>{team?.name ?? "—"}</small>
                ) : (
                  <Num n={x.tier} />
                )}
              </motion.button>
            );
          })}
        </section>
      ))}
    </div>
  );
}
