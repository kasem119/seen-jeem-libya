"use client";
import { Rules } from "@/components/game/rules";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  TEAM_IDS,
  TEAM_COLOR_TOKENS,
  type TeamColorToken,
  type TeamId,
} from "@sjl/shared";
import { BRAND } from "@/config/brand";
import { defaults, toss, useMatch, other } from "@/hooks/use-match";
import { cue, useSfx } from "@/hooks/use-sfx";
import { ar, colors } from "@/components/game/copy-ar";
import { Crest } from "@/components/game/crest";
import { SettingsModal } from "@/components/game/settings-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Num } from "@/components/ui/badge";
export default function Setup() {
  const router = useRouter(),
    { match, dispatch } = useMatch(),
    { enabled, sound } = useSfx();
  const [starter, flip] = useState<TeamId>(toss),
    [names, name] = useState(ar.teams),
    [palette, paint] = useState<Record<TeamId, TeamColorToken>>({
      A: "turquoise",
      B: "amber",
    }),
    [settings, set] = useState(match?.settings ?? defaults),
    [panel, open] = useState("");

  const label = (id: TeamId) => names[id].trim() || ar.teams[id];
  function start() {
    dispatch({
      type: "START_MATCH",
      matchId: crypto.randomUUID(),
      teamA: { name: label("A"), color: palette.A },
      teamB: { name: label("B"), color: palette.B },
      starterTeam: starter,
      settings: { ...settings, sfxEnabled: enabled },
    });
    cue("select");
    router.push("/play");
  }
  return (
    <div className="setup" data-reduced-motion={settings.reducedMotion}>
      <header>
        <Rules settings={settings} />
        <Crest />
        <h1>{BRAND.nameAr}</h1>
        <p>{BRAND.taglineAr}</p>
      </header>
      <div className="row">
        <h2>{ar.setup}</h2>
        {match && (
          <Button onClick={() => router.push("/play")}>{ar.resume}</Button>
        )}
      </div>
      <div className="duo">
        {TEAM_IDS.map((id) => (
          <Card key={id}>
            <label style={{ color: colors[palette[id]] }}>
              <strong>◆ {ar.teams[id]}</strong>
              <input
                dir="auto"
                type="text"
                maxLength={18}
                value={names[id]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => name({ ...names, [id]: e.target.value })}
              />
            </label>
            <div className="swatches">
              {TEAM_COLOR_TOKENS.map((k) => (
                <button
                  key={k}
                  aria-label={ar.teams[id] + " • " + ar.colors[k]}
                  aria-pressed={palette[id] === k}
                  disabled={palette[other(id)] === k}
                  onClick={() => {
                    paint({ ...palette, [id]: k });
                    cue("select");
                  }}
                >
                  <span style={{ backgroundColor: colors[k] }}>
                    {palette[id] === k ? "✓" : ""}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <div className="row">
        <Button variant="ghost" title={ar.flip} onClick={() => flip(toss())}>
          ⚄ {ar.starter}{" "}
          <bdi style={{ color: colors[palette[starter]] }}>
            {label(starter)}
          </bdi>
        </Button>
        <Button variant="ghost" onClick={() => open("settings")}>
          ⚙ {ar.settings} · <Num n={settings.answerSeconds} />
          {settings.stealEnabled && (
            <>
              {" "}
              / <Num n={settings.stealSeconds} />
            </>
          )}
        </Button>
      </div>
      <Button
        variant="primary"
        className="launch"
        onClick={() =>
          match && match.phase !== "finished" ? open("replace") : start()
        }
      >
        {ar.start} <span className="inline-block rtl:-scale-x-100">→</span>
      </Button>
      {panel === "settings" && (
        <SettingsModal
          initial={{ ...settings, sfxEnabled: enabled }}
          save={(x) => {
            set(x);
            sound(x.sfxEnabled);
          }}
          close={() => open("")}
        />
      )}
      {panel === "replace" && (
        <ConfirmDialog
          title={ar.replace}
          close={() => open("")}
          accept={start}
        />
      )}
    </div>
  );
}
