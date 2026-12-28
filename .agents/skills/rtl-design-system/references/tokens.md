# Design Tokens (`tokens.md`)

Tailwind CSS v4 `@theme` custom properties for Seen Jeem Libya.

```css
@theme {
  /* Core Stage Surfaces */
  --color-bg: #0a1628; /* Deep night navy canvas */
  --color-surface: #102341; /* Primary card & panel surface */
  --color-surface-2: #16305a; /* Elevated / hover / board cell surface */

  /* Brand & Accents */
  --color-primary: #1e6fd9; /* Mediterranean blue */
  --color-gold: #d9a441; /* Desert gold (active rings, focus, highlights) */
  --color-gold-soft: #f2d28b; /* Soft gold highlights & headings */
  --color-sand: #e9dcc3; /* Warm sand subtle borders / labels */

  /* Text */
  --color-text: #f5f1e8; /* Primary light text */
  --color-muted: #9fb0c8; /* Secondary / metadata text */

  /* Semantic Status */
  --color-success: #22c55e;
  --color-danger: #e5484d;

  /* Default Team Colors (user-customizable in Setup) */
  --color-team-a: #2ec4b6; /* Turquoise */
  --color-team-b: #f59e0b; /* Amber */

  /* Tiny Flag Accents ONLY (confetti / micro badges — never large fills) */
  --color-flag-red: #e70013;
  --color-flag-black: #000000;
  --color-flag-green: #239e46;

  /* Typography */
  --font-display: var(--font-reem-kufi), "Reem Kufi", sans-serif;
  --font-sans: var(--font-ibm-plex-arabic), "IBM Plex Sans Arabic", sans-serif;

  /* Radii & Motion */
  --radius-card: 1rem;
  --radius-cell: 0.75rem;
  --ease-snappy: cubic-bezier(0.22, 1, 0.36, 1);
  --duration-fast: 150ms;
  --duration-normal: 260ms;
  --duration-score: 380ms;
}
```

## Verified Contrast Notes (WCAG AA ≥ 4.5:1 for normal text)

Check every text/background pairing before shipping custom team colors or overlays:

- `--color-text` (`#F5F1E8`) on `--color-bg` (`#0A1628`): **~16.0:1** (AAA)
- `--color-text` (`#F5F1E8`) on `--color-surface` (`#102341`): **~13.8:1** (AAA)
- `--color-text` (`#F5F1E8`) on `--color-surface-2` (`#16305A`): **~11.2:1** (AAA)
- `--color-muted` (`#9FB0C8`) on `--color-bg` (`#0A1628`): **~8.2:1** (AAA)
- `--color-muted` (`#9FB0C8`) on `--color-surface` (`#102341`): **~7.0:1** (AA/AAA)
- `--color-gold` (`#D9A441`) on `--color-bg` (`#0A1628`): **~7.7:1** (AAA)
- `--color-bg` (`#0A1628`) on `--color-gold` (`#D9A441`) button text: **~7.7:1** (AAA)
- `--color-team-a` (`#2EC4B6`) on `--color-bg` (`#0A1628`): **~8.7:1** (AAA)
- `--color-team-b` (`#F59E0B`) on `--color-bg` (`#0A1628`): **~8.8:1** (AAA)
- `--color-bg` (`#0A1628`) on `--color-team-a` / `--color-team-b`: **≥8.7:1** (use dark navy text on solid team badges!)
- `--color-text` (`#F5F1E8`) on `--color-primary` (`#1E6FD9`): **~4.5:1** — reserve solid primary buttons for bold/large text (`>= 18px` bold) or darken hover/active slightly to guarantee AA headroom.
- `--color-danger` (`#E5484D`) on `--color-bg`: **~4.6:1** — use `#FF6B70` for small error text if needed on `--color-surface-2`.
