import { useEffect } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { cue } from "@/hooks/use-sfx";
import { Num } from "../ui/badge";
import { ar } from "./copy-ar";
export function TimerRing({
  suspended = false,
  clock,
  total,
  expire,
}: {
  suspended?: boolean;
  clock: string;
  total: number;
  expire: () => void;
}) {
  const { remaining, urgent, paused, toggle } = useCountdown(
    clock,
    total,
    expire,
    suspended,
  );
  useEffect(() => {
    if (urgent && !paused && remaining) cue("tick");
  }, [urgent, paused, remaining]);
  return (
    <button
      className="timer"
      data-urgent={urgent && !paused}
      onClick={toggle}
      title={paused ? ar.go : ar.pause}
    >
      <svg viewBox="0 0 100 100" fill="none" strokeWidth="6" aria-hidden>
        <circle cx="50" cy="50" r="46" stroke="#16305a" />
        <circle
          cx="50"
          cy="50"
          r="46"
          stroke="currentColor"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - (100 * remaining) / total}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <Num n={remaining} />
      <small>{paused ? ar.go : "Ⅱ"}</small>
    </button>
  );
}
