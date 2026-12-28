---
trigger: model_decision
description: Testing strategy and QA gates. Read when writing tests, finishing a task, or reviewing.
---

# Testing & QA Rules

## Testing Pyramid

### 1. Unit Tests — Vitest (TDD required for core logic)

- **Scope:** `packages/game-engine` and `packages/content-schema`.
- **Methodology:** Write the failing test first for every state transition, lifeline rule, undo snapshot, and invariant in `.agents/rules/game-rules.md`.
- **Coverage target:** **≥95% branch coverage** for `packages/game-engine`.
- **Content tests:** Validate schema parsing, duplicate IDs, distinct source domains, and tier balance rules.

### 2. Component Tests — Vitest + Testing Library

- Cover critical interactive components: `TimerRing`, `LifelineBar`, `AwardSheet`, `Scoreboard`, and `CategoryCard`.
- Test keyboard/focus behavior, disabled states, Western-digit formatting, and host confirmation actions.

### 3. End-to-End, RTL & Accessibility — Playwright

Run Playwright against the built app (or local preview) at all **5 required viewports**:

| Label          | Resolution  | Target Device                    |
| -------------- | ----------- | -------------------------------- |
| Phone portrait | `390×844`   | Mobile host / controller preview |
| iPad portrait  | `820×1180`  | Tablet handheld                  |
| iPad landscape | `1180×820`  | Tablet tabletop party            |
| Laptop         | `1366×768`  | Standard laptop / projector      |
| Smart TV       | `1920×1080` | Living-room TV shared screen     |

Required E2E suites:

- **Full match flow:** Setup → alternating category draft → board → question → timer → steal → reveal → award → undo → finish → rematch.
- **Lifelines:** دبّلها (before question + steal earns base points only), اتصل بصاحبك (+30s timer extension), جاوب إجابتين (badge shown, second lifeline blocked).
- **Tie-breaker:** Force tied final score → sudden death → winner screen.
- **Admin flow:** Login → create/edit draft → approve as `owner` (blocked for `editor`) → verify question appears in public match pool → audit log recorded.
- **Persistence:** Refresh mid-question and confirm state restores from `localStorage`.

## RTL & Visual QA Checks

- Assert `<html lang="ar" dir="rtl">` on every route.
- **Physical CSS ban:** Lint/grep gate must flag Tailwind physical directional utilities (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`) in app source. Use logical equivalents (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`).
- Capture screenshots across all 5 viewports and inspect them visually (including via `playwright-mcp` during UI review phases) for clipping, Arabic font rendering, bidirectional number isolation, TV safe-area margins, and overflow.

## Accessibility & Performance Targets

- **axe-core** scan inside Playwright: **0 serious or critical** violations across game and admin routes.
- Keyboard/TV-remote navigation: visible gold focus ring on every interactive control; arrow-key navigation across the board grid.
- **Lighthouse (mobile) & PWA:** Performance **≥90**, Accessibility **≥95**, Best Practices **≥95**, installable PWA manifest & service worker checks passing.

## Definition of Done (Every Task / PR)

1. Implementation strictly follows `AGENTS.md` and applicable rules/skills.
2. `pnpm lint && pnpm typecheck && pnpm test` pass with zero errors.
3. New or modified engine logic has matching TDD unit tests and keeps branch coverage ≥95%.
4. UI changes include RTL checks, screenshot inspection on affected viewports, and zero new axe serious/critical issues.
5. No physical directional CSS classes, hard-coded UI strings, or secrets introduced.
6. Content changes pass `pnpm content:validate` and keep status `pending_review`.
7. Relevant phase-gate reviewer signs off before merging or moving to the next phase.
