"use client";
import { Rules } from "@/components/game/rules";
import { useState } from "react";
import Link from "next/link";
import { useMatch } from "@/hooks/use-match";
import { cue, useSfx } from "@/hooks/use-sfx";
import type { GameAction } from "@sjl/shared";
import { BRAND } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Num } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SettingsModal } from "@/components/game/settings-modal";
import { GameBoard } from "@/components/game/game-board";
import { Scoreboard } from "@/components/game/scoreboard";
import { ResultsView } from "@/components/game/results-view";
import { QuestionModal } from "@/components/game/question-modal";
import { Draft } from "@/components/game/draft";
import { ar, colors } from "@/components/game/copy-ar";
export default function Play() {
  const { match: s, dispatch, configure, error, demo } = useMatch(),
    { enabled, sound } = useSfx(),
    [panel, open] = useState("");
  if (!s)
    return (
      <>
        <Rules />
        <Link href="/setup" className="btn primary">
          {ar.start}
        </Link>
      </>
    );
  const close = () => open("");
  function send(a: GameAction) {
    if (!dispatch(a)) return;
    const phase = useMatch.getState().match?.phase;
    if (a.type === "SELECT_CELL" || a.type === "AWARD")
      localStorage.removeItem("sjl-clock");
    cue(
      phase === "finished"
        ? "victory"
        : phase === "stealActive"
          ? "steal"
          : a.type === "USE_LIFELINE"
            ? "lifeline"
            : a.type === "AWARD"
              ? a.to === "none"
                ? "wrong"
                : "correct"
              : "select",
    );
  }
  const picked = s.draft.pickedCategoryIds,
    team = s.teams[s.draft.currentDrafter],
    draft = s.phase === "categoryDraft",
    done = s.phase === "finished";
  return (
    <>
      {!s.activeCell && !s.tieBreaker && <Rules settings={s.settings} />}
      {error && <p role="alert">{error}</p>}
      {demo && <p>{ar.demo}</p>}
      {done ? (
        <ResultsView s={s} send={send} />
      ) : draft ? (
        <>
          <header>
            <h1>{ar.draft}</h1>

            <h3 aria-live="polite">
              {ar.turn}{" "}
              <bdi style={{ color: colors[team.color] }}>{team.name}</bdi>
              <bdi dir="ltr">
                <Num n={picked.length} /> / <Num n={6} />
              </bdi>
            </h3>
          </header>
          <Draft key={s.matchId} s={s} send={send} />
        </>
      ) : (
        <>
          <Scoreboard s={s} />
          <GameBoard s={s} send={send} />
          <QuestionModal s={s} send={send} />
        </>
      )}
      <footer className="row">
        <Link className="btn ghost" href="/setup">
          {BRAND.nameAr}
        </Link>
        {!draft && (
          <Button disabled={!s.history.length} onClick={() => open("undo")}>
            {ar.undo}
          </Button>
        )}
        <Button onClick={() => open("settings")}>{ar.settings}</Button>
        <Button
          onClick={() => {
            sound(!enabled);
            configure({ ...s.settings, sfxEnabled: !enabled });
          }}
        >
          {enabled ? ar.mute : ar.sound}
        </Button>
        {s.phase === "board" && (
          <Button variant="danger" onClick={() => open("end")}>
            {ar.end}
          </Button>
        )}
      </footer>
      {panel === "settings" && (
        <SettingsModal
          initial={{ ...s.settings, sfxEnabled: enabled }}
          close={close}
          save={(x) => {
            configure(x);
            sound(x.sfxEnabled);
          }}
        />
      )}
      {(panel === "undo" || panel === "end") && (
        <ConfirmDialog
          title={panel === "undo" ? ar.undo : ar.end}
          close={close}
          accept={() => {
            send({ type: panel === "undo" ? "UNDO" : "END_MATCH" });
            close();
          }}
        />
      )}
    </>
  );
}
