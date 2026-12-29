# Codex Task Spec: P2 — Libyan RTL Design System, Game Screens & 6×6 Board

- **Assigned Agent:** GPT-6.3 Astra (OpenAI Codex)
- **Target Branch:** `codex/p2-ui-and-board`
- **Base Branch:** `origin/main`
- **Reviewer / Integrator:** Gemini 4 Neon (Antigravity)

---

## 1. Git & Strict File Ownership Protocol

Before writing any code:

```bash
git fetch origin
git checkout -b codex/p2-ui-and-board origin/main
```

### ALLOWED Paths (Codex Owned — Edit/Create ONLY here)

- `apps/web/src/components/**`
- `apps/web/src/app/(game)/**`
- `apps/web/src/styles/**`
- `apps/web/src/hooks/**`
- `apps/web/public/sfx/**`

### FORBIDDEN Paths (Antigravity Owned — DO NOT TOUCH)

- `packages/**` (`shared`, `game-engine`, `db`, `content-schema`)
- `apps/web/src/app/api/**`
- `apps/web/src/server/**`
- `apps/web/src/lib/**` (read-only; do not edit `src/lib/i18n/ar.ts` directly — place P2 UI copy in `apps/web/src/components/game/copy-ar.ts` so there are zero merge conflicts)
- `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/app/page.tsx`
- `content/**`, `e2e/**`, `.agents/**`, root configs (`package.json`, `pnpm-lock.yaml`, `eslint.config.mjs`, `wrangler.jsonc`, `apps/web/package.json`, `apps/web/next.config.ts`)

> **Already installed in `apps/web` for you:** `motion` (Framer Motion), `zustand`, `clsx`, Tailwind CSS v4, `@sjl/shared`, `Reem Kufi` (`font-display`) and `IBM Plex Sans Arabic` (`font-sans`) CSS variables. Do not add new npm dependencies.

---

## 2. Required Reading Before Starting

1. `AGENTS.md` — golden rules and RTL standards.
2. `.agents/rules/game-rules.md` — canonical rules for turns, 6×6 board, 3 lifelines, timers, steal window, undo, and tie-breaker.
3. `.agents/skills/rtl-design-system/SKILL.md` & `.agents/skills/rtl-design-system/references/tokens.md` — exact palette, typography, motifs, responsive breakpoints, and contrast ratios.
4. `packages/shared/src/constants.ts`, `packages/shared/src/game.ts`, `packages/shared/src/content.ts` — exact TypeScript contracts to import from `@sjl/shared`.
5. `apps/web/src/config/brand.ts` — read brand name/tagline from `BRAND` (never hard-code "سين جيم ليبيا" inside JSX).

---

## 3. Goal & Architecture

Build the complete, responsive, Arabic RTL interactive frontend for **Seen Jeem Libya** (from Home/Setup through Category Draft, 6×6 Game Board, Question/Reveal Modal, Timers, Lifelines, Steal Window, Award Sheet, Tie-Breaker, Results, and Settings) using the exact TypeScript contracts from `@sjl/shared`.

Because Gemini 4 Neon is implementing the pure reducer in `packages/game-engine` in parallel, build a clean, isolated local state adapter in `apps/web/src/hooks/use-mock-match.ts` that implements the exact `MatchState` and `GameAction` contracts from `@sjl/shared` with rich Libyan mock data (10 categories × 6 sample questions each). In P3, Gemini 4 Neon will swap this adapter to call `@sjl/game-engine` with minimal glue.

---

## 4. Deliverables

### A) Design System & Styling

1. **`apps/web/src/styles/game.css`** (imported inside `apps/web/src/app/(game)/layout.tsx`):
   - TV safe-area utility (`>= 1600px`: `5%` outer padding), Ghadames geometric SVG background pattern (`<= 6%` opacity), Tripoli Old City arch frame styling, and crisp `3px solid var(--color-gold)` focus-visible ring.
   - Honor `@media (prefers-reduced-motion: reduce)` and a `[data-reduced-motion="true"]` override.
2. **Core UI Primitives (`apps/web/src/components/ui/`):**
   - `button.tsx` — primary (gold with dark navy `#0A1628` text), secondary (surface-2), danger, ghost variants; minimum `44×44px` hit target; crisp gold focus ring.
   - `card.tsx` — deep Mediterranean surface (`bg-surface` / `bg-surface-2`) with subtle warm sand border.
   - `modal.tsx` — accessible dialog with Escape close (when allowed), backdrop blur, focus trap/restoration.
   - `badge.tsx` — status chips, point tier pills, team pills (dark navy text `#0A1628` on bright team colors for AAA contrast).
   - `confirm-dialog.tsx` — host confirmation dialog (used for Undo and End Match Early).
   - `tripoli-arch-frame.tsx` — subtle pointed/horseshoe Tripoli Old City arch SVG framing the Question Card and Reveal Modal.
   - `ghadames-backdrop.tsx` — subtle repeating Ghadames geometric SVG motif at `<= 6%` opacity.

### B) Copy & Formatting

3. **`apps/web/src/components/game/copy-ar.ts`**:
   - Centralize **all** Arabic UI copy in warm Libyan dialect (zero hard-coded Arabic strings inside JSX):
     - Start: **يلا نبدوا**
     - Correct: **صح عليك!**
     - Wrong: **هاردلك**
     - Lifelines: **دبّلها** · **اتصل بصاحبك** · **جاوب إجابتين**
     - Rematch: **شن رايك تعاودوا؟**
     - Plus labels for Setup, Draft, Board, Steal, Reveal, Award, Undo, Tie-Breaker, Results, and Settings.
   - Format all scores, timers, and point tiers (`200`, `400`, `600`) with Western digits `0–9` using `Intl.NumberFormat("ar-LY", { numberingSystem: "latn" })` and `tabular-nums` inside `<bdi dir="ltr">`.

### C) Hooks & Audio (`apps/web/src/hooks/` & `apps/web/public/sfx/`)

4. **`apps/web/src/hooks/use-mock-match.ts`**:
   - Strictly typed against `@sjl/shared` (`MatchState`, `GameAction`, `CategorySummary`, `BoardColumn`, `BoardCell`, `GAME_DEFAULTS`).
   - Includes 10 realistic Libyan mock categories matching `CATEGORY_IDS` (at least 6 sample questions per category: 2×200, 2×400, 2×600) plus reserve `400`-tier tie-breaker questions.
   - Persists match state in `localStorage` so refreshing mid-question restores the exact phase and scores.
5. **`apps/web/src/hooks/use-countdown.ts`**:
   - Smooth countdown hook supporting pause/resume, `+30s` bonus extension (**اتصل بصاحبك**), final-10s urgency flag, and `onExpire` callback.
6. **`apps/web/src/hooks/use-sfx.ts`** + **`apps/web/public/sfx/LICENSES.md`**:
   - Preloadable SFX manager with Web Audio API synthesized fallback cues (`select`, `tick`, `correct`, `wrong`, `lifeline`, `steal`, `victory`) so audio works cleanly offline without broken 404s.
   - Unlocks audio strictly after first user gesture; persists global mute toggle in `localStorage`.

### D) Interactive Game Components (`apps/web/src/components/game/`)

7. **`scoreboard.tsx`**:
   - Persistent top bar displaying Team A & Team B names, color badges, animated score count-up (`300–400ms`), active-turn highlight ring, and 3 lifeline status chips per team (used vs available).
8. **`category-card.tsx`**:
   - Displays category title, description, playable question count badge, selected order badge, and disabled state when `!category.isPlayable`.
9. **`game-board.tsx`**:
   - **6×6 Seen Jeem Board:** 6 category columns × 6 cells (`200, 200, 400, 400, 600, 600`).
   - Responsive layout:
     - Phone (`< 640px`): smooth horizontally scroll-snapped category columns or compact 2-column switcher.
     - Tablet / Laptop / Smart TV (`>= 1600px`): full 6-column grid with `5%` TV safe-area padding.
   - Keyboard & TV-remote arrow-key navigation across unplayed cells.
   - Played cells show subtle awarded team tint/badge and cannot be re-selected.
   - Host action bar: Undo Last Award, Settings, End Match Early, Mute toggle.
10. **`timer-ring.tsx`**:
    - Circular SVG countdown ring with Western-digit `tabular-nums` display and urgency pulse during the final `10s`.
11. **`lifeline-bar.tsx`**:
    - Phase-gated controls:
      - **دبّلها** enabled ONLY in `cellSelected` (before question is shown).
      - **اتصل بصاحبك** (`+30s`) and **جاوب إجابتين** (`2 attempts` badge) enabled ONLY in `questionActive`.
    - Enforces at most 1 lifeline per question per team and 1 use per lifeline per match.
12. **`question-modal.tsx`**:
    - Framed with `TripoliArchFrame`.
    - Handles `cellSelected` (pre-question **دبّلها** window + "اعرض السؤال"), `questionActive` (prompt text, optional media image, `TimerRing`, `LifelineBar`, "2 attempts" badge when **جاوب إجابتين** is active, host buttons for Steal / Reveal), `stealActive` (`StealOverlay`), and `reveal` (answer + explanation + `AwardSheet`).
13. **`steal-overlay.tsx`**:
    - High-clarity banner for the opposing team's `15s` steal window + Skip to Reveal button.
14. **`award-sheet.tsx`**:
    - Host buttons: Award to Active Team (shows `base × 2` if **دبّلها** active), Award to Other Team (steal — always `basePoints` only!), or No One (`0`).
15. **`results-view.tsx`**:
    - Winner celebration hero, lightweight confetti burst using tiny Libyan flag accent colors (`#E70013`, `#000000`, `#239E46`, `#D9A441`) respecting reduced motion, final score comparison, and **شن رايك تعاودوا؟** (Rematch) CTA.
16. **`settings-modal.tsx`**:
    - Configure `answerSeconds`, `stealSeconds`, `stealEnabled`, `sfxEnabled`, and `reducedMotion` override.

### E) App Router Screens (`apps/web/src/app/(game)/`)

17. **`apps/web/src/app/(game)/layout.tsx`**:
    - Imports `@/styles/game.css`, wraps game routes with `GhadamesBackdrop` and TV safe-area layout.
18. **`apps/web/src/app/(game)/setup/page.tsx`**:
    - Brand header (from `BRAND`), Quick Start / Resume saved match, Team A & B name inputs, accessible `TEAM_COLOR_TOKENS` swatches, timer/steal settings, coin-flip starter preview, and **يلا نبدوا** CTA routing to `/play`.
19. **`apps/web/src/app/(game)/play/page.tsx`**:
    - Full interactive match flow driving `categoryDraft` → `board` → `cellSelected` → `questionActive` → `stealActive` → `reveal` → `tieBreaker` → `finished`.

---

## 5. Strict Quality & Verification Gates

1. **Zero physical Tailwind classes:** NEVER use `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `rounded-l-`, `rounded-r-`, `border-l-`, `border-r-`, `text-left`, or `text-right`. Use logical utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `rounded-s-`, `rounded-e-`, `border-s-`, `border-e-`, `text-start`, `text-end`). ESLint enforces this as an error.
2. **Directional icons:** Mirror directional arrows/chevrons/undo icons with `rtl:-scale-x-100`.
3. **Arabic typography:** `line-height >= 1.6`, NEVER apply `tracking-*` or `italic` to Arabic text.
4. **Strict TypeScript:** Zero `any`, zero unhandled union branches, satisfies `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.
5. **Contrast & A11y:** ≥4.5:1 contrast (dark navy text `#0A1628` on gold/turquoise/amber buttons), ≥44px touch targets, `3px solid #D9A441` visible focus rings, `prefers-reduced-motion` honored.

### Required Commands Before Pushing

```bash
pnpm typecheck
pnpm lint
pnpm test
git status
```

Confirm `git status` shows ONLY files under Codex-owned paths, then commit and push:

```bash
git add apps/web/src/components apps/web/src/app/(game) apps/web/src/styles apps/web/src/hooks apps/web/public/sfx
git commit -m "feat(ui): build Libyan RTL design system, setup, draft, and 6x6 game board"
git push -u origin codex/p2-ui-and-board
```
