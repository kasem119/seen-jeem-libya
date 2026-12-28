---
trigger: model_decision
description: Canonical Seen Jeem Libya game rules and engine state machine. Read before touching game logic, game UI, or tests of either.
---

# Game Rules & Engine State Machine

This file is the **single source of truth** for gameplay behavior in `packages/game-engine` and all game screens.

## Teams & Match Setup

- **2 teams** per match (`'A'` and `'B'`). Each team sets a name and an accessible color token during setup.
- **Configurable settings (defaults):**
  - `answerSeconds`: `60`
  - `stealSeconds`: `15`
  - `callFriendBonusSeconds`: `30`
  - `stealEnabled`: `true`
  - `sfxEnabled`: `true`
  - `reducedMotion`: follows OS `prefers-reduced-motion` (can be overridden)

## Category Draft

- **6 categories per match**, picked alternately: `A, B, A, B, A, B` (3 categories per team).
- A coin flip / random draw decides which team picks first (seeded/passed into the action so the engine stays pure).
- No duplicate categories allowed.
- Only categories with **≥6 approved questions** (at least 2 per tier: `200`, `400`, `600`) are selectable.

## Board Structure

- **6 categories × 6 cells = 36 cells.**
- Each category column contains two cells of each point tier: `200, 200, 400, 400, 600, 600`.
- When creating the board, assign one approved question per cell randomly, preferring questions not in the device's `playedQuestionIds` list (falling back to previously played questions only if the unseen pool for that tier is exhausted).
- The active turn **alternates after every cell**, regardless of who answered correctly or whether anyone scored.

## Turn & Cell Flow

1. **Select cell:** Active team picks any unplayed cell.
2. **Pre-question lifeline window (`cellSelected`):** Before the question text/media is shown, the active team may activate **دبّلها (Double Points)**. It cannot be activated after the question is revealed.
3. **Show question (`questionActive`):** Host shows the question and starts the active-team timer (`answerSeconds`, default `60s`). Active team may use **اتصل بصاحبك** or **جاوب إجابتين** during this timer (if no lifeline was already used on this question).
4. **Steal window (`stealActive`):** If `stealEnabled` is `true` and the active team fails or times out, the opposing team gets a `stealSeconds` window (default `15s`) before the answer is revealed. The host may skip the steal window straight to reveal.
5. **Reveal (`reveal`):** Host reveals the correct answer (and optional explanation).
6. **Award:** Host awards the cell to:
   - **Active team:** earns `basePoints × 2` if **دبّلها** was active, else `basePoints`.
   - **Other team (steal):** earns `basePoints` only (**دبّلها** never applies to a steal).
   - **No one:** `0` points awarded.
7. **Undo:** Host may trigger **undo last award** (restores previous scores, cell played status, active turn, and any lifeline consumed on that cell).
8. Advance back to `board` with turn switched to the other team.

## Lifelines (وسائل المساعدة)

Each team gets **3 lifelines**, each usable **once per match**.
Constraints:

- Usable **only on the team's own turn**.
- At most **1 lifeline per question per team** (e.g., cannot combine دبّلها with اتصل بصاحبك on the same cell).

| Lifeline      | Arabic Name      | Allowed Phase                          | Effect                                                                                    |
| ------------- | ---------------- | -------------------------------------- | ----------------------------------------------------------------------------------------- |
| Double Points | **دبّلها**        | `cellSelected` (before question shown) | Doubles points if and only if the active team answers correctly. Steal earns base points. |
| Call a Friend | **اتصل بصاحبك**  | `questionActive` (during own timer)    | Adds `callFriendBonusSeconds` (default `+30s`) to the active timer.                       |
| Two Answers   | **جاوب إجابتين** | `questionActive` (during own timer)    | Team may submit two spoken guesses; UI displays a "2 attempts" badge for the host.        |

## End of Match & Tie-Breaker

- Match ends when all **36 cells** are played, or when the host triggers **end match early**.
- **Tie-breaker (sudden death):** If scores are tied at match end, pull a reserve `400`-tier question from a category **not used in the current match** (falling back to any unused `400` question if no unused category exists). Teams alternate `30s` attempts; the first correct answer wins.
- **Results (`finished`):** Displays winner, final scores, celebration/confetti, victory SFX, and rematch option (keeps team names/colors, starts a fresh category draft).

## Question Type Support

- Phase 1 renders only `type: "open"` (host-judged spoken answers).
- The schema supports optional `type: "mcq"` for future modes; the engine leaves room for it without coupling Phase 1 UI to MCQ.

## Engine State Machine

```mermaid
stateDiagram-v2
    [*] --> setup
    setup --> categoryDraft: START_MATCH
    categoryDraft --> categoryDraft: PICK_CATEGORY (picks < 6)
    categoryDraft --> board: PICK_CATEGORY (6th pick)
    board --> cellSelected: SELECT_CELL
    cellSelected --> cellSelected: USE_LIFELINE (double)
    cellSelected --> questionActive: SHOW_QUESTION
    questionActive --> questionActive: USE_LIFELINE (callFriend / twoAnswers)
    questionActive --> stealActive: TIMER_EXPIRED / START_STEAL (if stealEnabled)
    questionActive --> reveal: REVEAL_ANSWER
    stealActive --> reveal: TIMER_EXPIRED / REVEAL_ANSWER
    reveal --> board: AWARD (cells remaining)
    reveal --> tieBreaker: AWARD (last cell & tied)
    reveal --> finished: AWARD (last cell & winner)
    board --> tieBreaker: END_MATCH (tied)
    board --> finished: END_MATCH (winner)
    tieBreaker --> finished: AWARD (correct)
    tieBreaker --> tieBreaker: AWARD (none — next question)
    finished --> categoryDraft: REMATCH
    board --> board: UNDO
    reveal --> reveal: UNDO
```

### Engine Actions

- `START_MATCH` — initialize teams, settings, coin-flip starter, move to `categoryDraft`.
- `PICK_CATEGORY` — draft one category for the active drafter.
- `SELECT_CELL` — lock an unplayed cell and enter `cellSelected` (lifeline window).
- `USE_LIFELINE` — activate `double`, `callFriend`, or `twoAnswers` (validated by phase & usage rules).
- `SHOW_QUESTION` — transition from `cellSelected` to `questionActive`.
- `TIMER_EXPIRED` — notify the engine that the UI countdown reached `0` (the engine holds no `setInterval`).
- `START_STEAL` — move from `questionActive` to `stealActive` if `stealEnabled`.
- `REVEAL_ANSWER` — move from `questionActive` or `stealActive` to `reveal`.
- `AWARD` — payload `{ to: 'A' | 'B' | 'none' }`; only valid in `reveal` or `tieBreaker`.
- `UNDO` — pop the last committed history snapshot (reverts awards cleanly).
- `END_MATCH` — end early from `board` (transitions to `tieBreaker` or `finished`).
- `START_TIEBREAKER` — load reserve sudden-death question into `tieBreaker`.
- `REMATCH` — reset board/lifelines/scores while keeping team identities and settings.

### Hard Invariants

1. Scores are never negative (`>= 0`).
2. Each lifeline can be used at most once per team per match, and at most one lifeline per question per team.
3. No cell can be selected or awarded twice (unless undone).
4. Active turn alternates after every completed cell regardless of award recipient.
5. **دبّلها** multiplies points **only** for the active team; a steal always earns base points.
6. `AWARD` is rejected unless the state is `reveal` (or `tieBreaker`).
7. The engine contains zero timers, random calls, or side effects; timers live in the UI and dispatch `TIMER_EXPIRED`, and randomness/timestamps are passed into actions.

## Critical QA Edge Cases

- `UNDO` immediately after a doubled win (restores score, cell, turn, and returns the `double` lifeline).
- `UNDO` immediately after a steal win.
- Timer expires while **اتصل بصاحبك** bonus seconds are active (must use extended deadline).
- Attempting to activate **دبّلها** after `SHOW_QUESTION` (must be rejected).
- Attempting to use a second lifeline on the same question (must be rejected).
- Match ending early or normally in a tie (must trigger `tieBreaker`).
- Category lacking ≥6 approved questions (must be hidden/disabled in `categoryDraft`).
- Browser refresh mid-question (Zustand `localStorage` restores exact phase & remaining state).
- Host attempting to call `AWARD` before `REVEAL_ANSWER` (must be rejected).
