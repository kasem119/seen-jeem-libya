import { useEffect, useState, useRef } from "react";
export function useCountdown(
  key: string,
  total: number,
  onExpire: () => void,
  suspended = false,
) {
  const [remaining, setRemaining] = useState(total),
    [manual, setPaused] = useState(() => {
      const saved = JSON.parse(localStorage.getItem("sjl-clock") ?? "null") as {
        key: string;
        rest: number | null;
      } | null;
      return saved?.key === key && saved.rest !== null;
    });
  const paused = manual || suspended;
  const callback = useRef(onExpire);
  useEffect(() => {
    callback.current = onExpire;
  });
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem("sjl-clock") ?? "null") as {
      key: string;
      end: number;
      rest: number | null;
      total: number;
    } | null;
    const end =
      saved?.key === key
        ? (saved.rest === null ? saved.end : Date.now() + saved.rest) +
          (total - saved.total) * 1000
        : Date.now() + total * 1000;
    localStorage.setItem(
      "sjl-clock",
      JSON.stringify({
        key,
        end,
        rest: paused ? end - Date.now() : null,
        total,
      }),
    );
    let fired = false;
    function update() {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(left);
      if (!left && !fired) {
        fired = true;
        callback.current();
      }
    }
    update();
    if (paused) return;
    const timer = setInterval(update, 100);
    return () => clearInterval(timer);
  }, [key, total, paused]);
  return {
    remaining,
    paused,
    toggle: () => setPaused((x) => !x),
    urgent: remaining <= 10,
  };
}
