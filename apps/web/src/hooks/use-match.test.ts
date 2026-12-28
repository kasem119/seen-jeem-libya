import { it, expect, beforeEach } from "vitest";
import { CATEGORY_IDS } from "@sjl/shared";
import { canUseLifeline, getEffectiveQuestionSeconds } from "@sjl/game-engine";
import { demoPool } from "../components/game/samples";
import { useMatch } from "./use-match";
const store = useMatch.getState;
const send = store().dispatch;
function match() {
  const s = store().match;
  if (!s) throw Error();
  return s;
}
beforeEach(() => {
  send({
    type: "START_MATCH",
    matchId: "fixture",
    starterTeam: "B",
    teamA: { name: "a", color: "amber" },
    teamB: { name: "b", color: "cobalt" },
  });
  const ids = CATEGORY_IDS.slice(0, 6);
  for (const categoryId of ids.slice(0, 5))
    send({ type: "PICK_CATEGORY", categoryId });
  expect(match().draft.currentDrafter).toBe("A");
  expect(store().completeDraft(CATEGORY_IDS[5], demoPool(ids))).toBe(true);
  expect(match().activeTeam).toBe("B");
});
it.each(["A", "B"] as const)(
  "uses engine polarity and restores double for %s",
  (to) => {
    const cell = match().board[0]?.cells[0];
    if (!cell) throw Error();
    send({ type: "SELECT_CELL", cellId: cell.cellId });
    expect(canUseLifeline(match(), "double")).toBe(true);
    send({ type: "USE_LIFELINE", lifeline: "double" });
    expect(match().teams.B.lifelines.double).toBe(false);
    send({ type: "SHOW_QUESTION" });
    if (to === "A") send({ type: "START_STEAL" });
    send({ type: "REVEAL_ANSWER" });
    send({ type: "AWARD", to });
    expect(store().playedQuestionIds).toContain(cell.question.id);
    expect(match().teams[to].score).toBe(to === "B" ? 400 : 200);
    send({ type: "UNDO" });
    expect(match().teams.B.lifelines.double).toBe(true);
  },
);
it("extends once", () => {
  send({
    type: "SELECT_CELL",
    cellId: match().board[0]?.cells[0]?.cellId ?? "",
  });
  send({ type: "SHOW_QUESTION" });
  send({ type: "USE_LIFELINE", lifeline: "callFriend" });
  expect(getEffectiveQuestionSeconds(match())).toBe(90);
  expect(canUseLifeline(match(), "twoAnswers")).toBe(false);
});
it("rotates reserves and teams exactly once", () => {
  send({ type: "END_MATCH" });
  const first = match().tieBreaker;
  expect(first?.currentTeam).toBe("B");
  send({ type: "REVEAL_ANSWER" });
  send({ type: "AWARD", to: "none" });
  expect(match().tieBreaker?.round).toBe(2);
  expect(match().tieBreaker?.currentTeam).toBe("A");
  expect(match().tieBreaker?.question.id).not.toBe(first?.question.id);
  send({ type: "REVEAL_ANSWER" });
  send({ type: "AWARD", to: "A" });
  expect(match().winner).toBe("A");
});
