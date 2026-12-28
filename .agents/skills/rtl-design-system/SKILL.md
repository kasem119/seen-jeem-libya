---
name: rtl-design-system
description: Arabic RTL UI/UX design system for Seen Jeem Libya — typography, color tokens, layout for phone/tablet/TV, motion, sound and Libyan visual identity. Use for any UI, styling, component, animation, or asset work.
---

# Seen Jeem Libya — RTL Design System

See [`references/tokens.md`](./references/tokens.md) for exact CSS custom properties, contrast notes, and Tailwind v4 `@theme` definitions.

## Design Principles

- **Sleek modern game-show energy:** Dark deep-navy stage canvas, high-contrast desert-gold highlights, bold scores, crisp card flips.
- **Subtle, authentic Libyan cues:** Ghadames geometric patterns at low opacity and Tripoli Old City arches as card frames — never cluttered clipart or wall-to-wall flag colors.
- **Zero-squint readability:** Comfortable from 3 meters on a 1920×1080 TV and single-handed on a 390px phone.

## RTL Mechanics

- Always set `<html lang="ar" dir="rtl">`.
- Use **logical Tailwind utilities only**: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `rounded-s-`, `rounded-e-`. Never use physical `ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`.
- Mirror directional icons (arrows, chevrons, back/next, undo) with `rtl:-scale-x-100`.
- Render **Western digits `0–9`** for scores, timers, and point tiers via `Intl.NumberFormat('ar-LY', { numberingSystem: 'latn' })` wrapped in `dir="ltr"` / `<bdi>` where mixed with Arabic prose.
- Set Arabic body `line-height >= 1.6`. **Never** apply `letter-spacing` (`tracking-*`) or italic styles to Arabic text.

## Typography

Load both families via `next/font/google` with `subsets: ['arabic', 'latin']` and `display: 'swap'`:

- **Display & Headings:** `Reem Kufi` — geometric Kufic voice with North African warmth.
- **Body, UI & Numbers:** `IBM Plex Sans Arabic` — crisp legibility with `tabular-nums` for scoreboards and countdown timers.

Scale fluidly with `clamp()`:

- Phone minimum body: `16px`.
- Smart TV (`1920px` wide) minimum body: `28px`.
- Question prompt hero: `clamp(1.5rem, 3.2vw, 3.25rem)`.
- Scoreboard numerals: `clamp(2rem, 4.5vw, 4.5rem)` with `tabular-nums`.

## Libyan Visual Identity & Motifs

- **Color palette:** Deep night navy (`#0A1628`), layered Mediterranean surfaces (`#102341`, `#16305A`), Mediterranean blue (`#1E6FD9`), desert gold (`#D9A441`), warm sand text (`#F5F1E8`), turquoise (`#2EC4B6`) & amber (`#F59E0B`) team defaults.
- **Flag colors** (`#E70013`, `#000000`, `#239E46`) are restricted strictly to **tiny accents** (e.g., celebratory confetti, subtle dot/badge), never large background fills.
- **Ghadames geometric motif:** Clean repeating triangle/diamond SVG patterns placed behind hero/board surfaces at `<= 6%` opacity. Stored in `apps/web/public/patterns/`.
- **Tripoli Old City arch:** Subtle pointed/horseshoe arch top border framing the question card and reveal modal. Stored in `apps/web/public/patterns/`.

## Responsive Breakpoints & Layout

| Tier     | Width                | Layout Rules                                                                                         |
| -------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| Phone    | `< 640px`            | Host-friendly compact UI; board uses horizontally scroll-snapped category columns or a 2-column grid |
| Tablet   | `640–1279px`         | Full 6-column board in landscape; comfortable touch cards in portrait                                |
| Laptop   | `1280–1599px`        | Full 6-column board + docked scoreboard header                                                       |
| Smart TV | `>= 1600px` (`16/9`) | Full 6-column board with **5% safe-area padding** on all sides and oversized readable typography     |

- Minimum touch target size: **44×44 px**.
- Keyboard / TV-remote support: crisp **3px solid gold (`#D9A441`) focus ring** with offset; arrow-key navigation across the 6×6 board grid.

## Screen & Component Inventory

Screens:

1. **Home** — brand mark, quick start, resume saved match, settings, subtle admin link.
2. **Team Setup** — names, accessible team color picker, timer/steal settings, coin flip preview.
3. **Category Draft** — 10+ category cards with art, alternating pick indicator (`A, B, A, B, A, B`), picked counter.
4. **Game Board** — persistent `Scoreboard` header, 6×6 grid of point cells (`200`, `400`, `600`), lifeline status chips, undo & end-match controls.
5. **Question View** — arch-framed card, optional media image, `TimerRing`, `LifelineBar` (phase-gated), host reveal trigger.
6. **Steal Overlay** — clear banner for opposing team's 15s steal window + skip button.
7. **Award Sheet** — host controls: Active Team / Other Team (steal) / No One + undo confirmation.
8. **Results** — winner hero, confetti burst, score summary, rematch CTA.
9. **Settings** — timers, steal toggle, SFX mute, reduced motion override.
10. **Admin Dashboard** — RTL layout with dense, readable data tables (`dir="ltr"` isolated for IDs, URLs, timestamps), review queue, form editor, media uploader, audit log.

Core components: `Button`, `Card`, `Modal`, `Badge`, `TimerRing`, `Scoreboard`, `CategoryCard`, `LifelineBar`, `AwardSheet`, `QuestionCard`, `ConfirmDialog`.

## Motion Guidelines

Use `motion` (Framer Motion):

- **Cell selection:** crisp card flip/scale (`220–320ms`).
- **Score update:** smooth numeric count-up (`300–400ms`).
- **Timer ring:** subtle urgency pulse during the final `10s`.
- **Victory:** short confetti burst (respects reduced motion).
- Keep UI transitions in the `150–400ms` range.
- Honor `prefers-reduced-motion` (and user setting): replace transforms/confetti with gentle opacity fades only.

## Sound Effects (SFX)

Managed by `apps/web/src/lib/audio/`:

- Cue list: `select`, `tick` (last 10s), `correct`, `wrong`, `lifeline`, `steal`, `victory`.
- Format: preloaded `.webm` (Opus) with `.mp3` fallback, **≤50 KB** each.
- Unlock Web Audio / playback strictly after the first user gesture.
- Global mute toggle persisted in `localStorage`.
- All assets must be CC0 or properly licensed and documented in `apps/web/public/sfx/LICENSES.md`.

## Copy Tone (Arabic + Libyan Dialect)

All strings live in `apps/web/src/lib/i18n/ar.ts`:

- **UI microcopy, buttons & celebrations:** warm, authentic Libyan dialect — e.g.:
  - Start: **يلا نبدوا**
  - Correct: **صح عليك!**
  - Wrong: **هاردلك**
  - Lifelines: **دبّلها** · **اتصل بصاحبك** · **جاوب إجابتين**
  - Rematch: **شن رايك تعاودوا؟**
- **Trivia questions:** clear, neutral Modern Standard Arabic (except `lib-proverbs` / dialect-tagged items).

## Asset Workflow

1. **Reference research:** Use `mobbin` MCP to gather inspiration for game boards, scoreboards, and trivia flows before designing screens.
2. **Brand & covers:** Use `canva` MCP for brand kits, logo drafts, and refined category covers, and `image-generator` (Nano Banana) for cohesive category illustrations.
3. **Standard category-art prompt:**
   > `"flat modern illustration, deep navy background (#0A1628), gold (#D9A441) and turquoise (#2EC4B6) accents, subtle geometric Ghadames pattern, no text, centered icon-like subject, 1:1 aspect ratio"`
4. **Export spec:** WebP format, exported at both `512×512` and `1024×1024` (optimized for fast PWA loading).

## UI PR Review Checklist

- [ ] `<html lang="ar" dir="rtl">` respected; zero physical directional classes (`ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right`).
- [ ] Directional icons mirrored (`rtl:-scale-x-100`); numbers use Western digits with `tabular-nums`.
- [ ] Zero hard-coded UI strings outside `src/lib/i18n/ar.ts`; brand name read from `src/config/brand.ts`.
- [ ] Color pairings meet ≥4.5:1 text contrast (checked against `references/tokens.md`).
- [ ] Touch targets ≥44px; visible gold focus ring on keyboard navigation.
- [ ] `prefers-reduced-motion` honored; SFX respects mute toggle.
- [ ] Tested visually across all 5 viewports (`390×844` → `1920×1080`).
