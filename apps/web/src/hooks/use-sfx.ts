import { useEffect, useState } from "react";
let ctx: AudioContext | undefined;
const tones = {
  select: 530,
  tick: 860,
  correct: 740,
  wrong: 145,
  lifeline: 460,
  steal: 330,
  victory: 980,
};
export function cue(name: keyof typeof tones) {
  if (!ctx || localStorage.getItem("sjl-mute") === "1") return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime,
    d = name === "tick" ? 0.065 : name === "victory" ? 0.65 : 0.19;
  o.frequency.value = tones[name];
  o.frequency.exponentialRampToValueAtTime(
    tones[name] * (name === "wrong" ? 0.5 : 1.35),
    t + d,
  );
  g.gain.setValueAtTime(0.075, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(t + d);
}
export function useSfx() {
  const [enabled, set] = useState(
    () => localStorage.getItem("sjl-mute") !== "1",
  );
  useEffect(() => {
    function unlock() {
      if (window.AudioContext) {
        ctx ??= new AudioContext();
        void ctx.resume();
      }
    }
    window.addEventListener("click", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("click", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, []);
  return {
    enabled,
    sound: (on: boolean) => {
      localStorage.setItem("sjl-mute", on ? "0" : "1");
      set(on);
    },
  };
}
