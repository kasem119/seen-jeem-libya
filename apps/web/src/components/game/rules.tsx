"use client";
import { useState } from "react";
import type { MatchState } from "@sjl/shared";
import { Button } from "../ui/button";
import { Modal } from "../ui/modal";
import { ar } from "./copy-ar";
import { createDefaultSettings } from "@sjl/game-engine";
const defaults = createDefaultSettings();
export function Rules({
  settings: x = defaults,
  onChange,
}: {
  settings?: MatchState["settings"];
  onChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  function change(value: boolean) {
    setOpen(value);
    onChange?.(value);
  }
  return (
    <>
      <div className="rules-bar">
        <Button aria-haspopup="dialog" onClick={() => change(true)}>
          <span aria-hidden className="size-6 rounded-full border leading-6">
            ؟
          </span>
          {ar.rules}
        </Button>
      </div>
      {open && (
        <Modal title={ar.rules} close={() => change(false)}>
          <div className="rules-content text-start">
            <header className="flex items-center justify-between">
              <h2>{ar.rules}</h2>
              <Button onClick={() => change(false)}>{ar.closeRules}</Button>
            </header>
            <h3>{ar.how}</h3>
            <p>{ar.howText}</p>
            <h3>{ar.timing}</h3>
            <p>{ar.flow(x.answerSeconds, x.stealSeconds, x.stealEnabled)}</p>
            <h3>{ar.aids}</h3>
            <p>{ar.limits}</p>
            <ul>
              {(
                [
                  [ar.double, ar.doubleRule],
                  [
                    ar.callFriend,
                    ar.bonus(
                      x.callFriendBonusSeconds,
                      x.answerSeconds + x.callFriendBonusSeconds,
                    ),
                  ],
                  [ar.twoAnswers, ar.twoRule],
                ] as const
              ).map(([name, desc]) => (
                <li key={name}>
                  <strong>{name}</strong> — {desc}
                </li>
              ))}
            </ul>
            <h3>{ar.finishRule}</h3>
            <p>{ar.finishText}</p>
          </div>
        </Modal>
      )}
    </>
  );
}
