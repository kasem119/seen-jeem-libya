import { useState } from "react";
import { Rules } from "./rules";
import { getEffectiveQuestionSeconds } from "@sjl/game-engine";
import { useMatch } from "@/hooks/use-match";
import Image from "next/image";
import { other, type Controls } from "@/hooks/use-match";
import { Modal } from "../ui/modal";
import { TripoliArchFrame } from "../ui/tripoli-arch-frame";
import { Badge, Num } from "../ui/badge";
import { Button } from "../ui/button";
import { TimerRing } from "./timer-ring";
import { AwardSheet } from "./award-sheet";
import { StealOverlay } from "./steal-overlay";
import { LifelineBar } from "./lifeline-bar";
import { ar, colors } from "./copy-ar";
export function QuestionModal({ s, send }: Controls) {
  const { phase: p, tieBreaker: t, activeCell: c, settings: x } = s,
    q = t?.question ?? c?.question;
  const localTie = useMatch((state) => state.localTie);
  const error = useMatch((state) => state.error);
  const [reading, setReading] = useState(false);
  if (!q) return null;
  const steal = p === "stealActive",
    team =
      s.teams[t?.currentTeam ?? (steal ? other(s.activeTeam) : s.activeTeam)],
    pre = p === "cellSelected",
    shown = p === "reveal" || t?.isAnswerRevealed;
  const title = t
    ? ar.tie
    : (s.board.find((b) => b.categoryId === q.categoryId)?.nameAr ?? "");
  const reveal = () => send({ type: "REVEAL_ANSWER" });
  const clock = [s.matchId, q.id, p, t?.round].join("/");
  return (
    <Modal title={title}>
      <TripoliArchFrame />
      {localTie && t && <p>{ar.localTie}</p>}
      {error && <p role="alert">{error}</p>}
      <Rules settings={x} onChange={setReading} />
      <div className="ownership" aria-live="polite">
        <Badge color={colors[team.color]}>
          {pre ? ar.role : steal ? ar.stealing : ar.owner}{" "}
          <bdi>{team.name}</bdi>{" "}
          {steal && (
            <>
              (<Num n={x.stealSeconds} /> {ar.seconds})
            </>
          )}
        </Badge>
      </div>
      <h3>
        {title} • <Num n={q.tier} /> {ar.points}
      </h3>
      {!pre && (
        <>
          <h2 className="prompt">{q.promptText}</h2>
          {q.mediaUrl && (
            <Image
              unoptimized
              className="mx-auto max-h-[25vh] object-contain"
              src={q.mediaUrl}
              alt={q.mediaAltAr ?? title}
              width={480}
              height={300}
            />
          )}
        </>
      )}
      {shown ? (
        <>
          <h2 aria-live="polite">{q.answerText}</h2>
          <p>{q.explanation}</p>
          {t ? (
            <div className="row">
              <Button
                variant="primary"
                onClick={() => send({ type: "AWARD", to: t.currentTeam })}
              >
                {ar.correct}
              </Button>
              <Button onClick={() => send({ type: "AWARD", to: "none" })}>
                {ar.wrong}
              </Button>
            </div>
          ) : (
            <AwardSheet s={s} send={send} />
          )}
        </>
      ) : (
        <>
          {!pre && (
            <TimerRing
              suspended={reading}
              key={clock}
              clock={clock}
              total={
                t
                  ? x.tiebreakerSeconds
                  : steal
                    ? x.stealSeconds
                    : getEffectiveQuestionSeconds(s)
              }
              expire={t ? reveal : () => send({ type: "TIMER_EXPIRED" })}
            />
          )}
          {!t && !steal && <LifelineBar s={s} send={send} />}
          {steal ? (
            <StealOverlay name={team.name} reveal={reveal} />
          ) : (
            <div className="row">
              {p === "questionActive" && x.stealEnabled && (
                <Button onClick={() => send({ type: "START_STEAL" })}>
                  {ar.steal}
                </Button>
              )}
              <Button
                variant="primary"
                onClick={pre ? () => send({ type: "SHOW_QUESTION" }) : reveal}
              >
                {pre ? ar.show : ar.reveal}
              </Button>
            </div>
          )}
        </>
      )}
      {pre && <p>{ar.flow(x.answerSeconds, x.stealSeconds, x.stealEnabled)}</p>}
    </Modal>
  );
}
