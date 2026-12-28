import { it, expect } from "vitest";
import { CATEGORY_IDS, type GameAction, type MatchState } from "@sjl/shared";
import { step } from "./use-mock-match";
function game() {
  let state: MatchState | null = null;
  function send(a: GameAction): MatchState {
    state = step(state, a);
    if (!state) throw Error();
    return state;
  }
  send({
    type: "START_MATCH",
    matchId: "test",
    starterTeam: "A",
    teamA: { name: "a", color: "amber" },
    teamB: { name: "b", color: "cobalt" },
  });
  for (const categoryId of CATEGORY_IDS.slice(0, 6))
    send({ type: "PICK_CATEGORY", categoryId });
  return send;
}
it.each(["A", "B"] as const)(
  "scores double for active team only and undoes %s",
  (to) => {
    const send = game();
    const board = send({ type: "AWARD", to }).board;
    expect(board.flatMap((b) => b.cells)).toHaveLength(36);
    send({ type: "SELECT_CELL", cellId: board[0]?.cells[0]?.cellId ?? "" });
    send({ type: "USE_LIFELINE", lifeline: "double" });
    send({ type: "SHOW_QUESTION" });
    expect(
      send({ type: "USE_LIFELINE", lifeline: "callFriend" }).activeCell
        ?.bonusSecondsAdded,
    ).toBe(0);
    if (to === "B")
      expect(send({ type: "TIMER_EXPIRED" }).phase).toBe("stealActive");
    send({ type: "REVEAL_ANSWER" });
    expect(send({ type: "AWARD", to }).teams[to].score).toBe(
      to === "A" ? 400 : 200,
    );
    const restored = send({ type: "UNDO" });
    expect(restored.teams.A.lifelines.double).toBe(false);
    expect(restored.board).toEqual(board);
    expect(restored.teams[to].score).toBe(0);
  },
);
it("alternates sudden death and resets", () => {
  const send = game();
  expect(send({ type: "END_MATCH" }).tieBreaker?.question.tier).toBe(400);
  send({ type: "TIMER_EXPIRED" });
  expect(send({ type: "AWARD", to: "none" }).activeTeam).toBe("B");
  send({ type: "REVEAL_ANSWER" });
  expect(send({ type: "AWARD", to: "B" }).winner).toBe("B");
  expect(send({ type: "REMATCH", matchId: "2", starterTeam: "A" }).phase).toBe(
    "categoryDraft",
  );
});
