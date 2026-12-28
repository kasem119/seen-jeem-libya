"use client";
import { useState, useEffect } from "react";
import { useMockMatch } from "@/hooks/use-mock-match";
import { MotionConfig } from "motion/react";
export function Stage({ children }: { children: React.ReactNode }) {
  const [ready, set] = useState(false);
  const reduced = useMockMatch((x) => x.match?.settings.reducedMotion);
  useEffect(() => {
    void Promise.resolve(useMockMatch.persist.rehydrate()).then(() =>
      set(true),
    );
  }, []);
  return (
    <MotionConfig reducedMotion={reduced ? "always" : "user"}>
      <div data-reduced-motion={reduced}>{ready && children}</div>
    </MotionConfig>
  );
}
