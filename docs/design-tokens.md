# Design tokens

The single source of truth for tokens is [`frontend/src/styles.css`](../frontend/src/styles.css);
this page is the reference. For the principles behind them see [`design.md`](design.md) §5
(colour) and §4 (type), and for screen-level usage [`docs/web-ui.md`](web-ui.md) §2.

Tokens are CSS custom properties. Components must reference tokens, never raw hex.

```
base palette (60-30-10 anchors)
  └─ ramps (--tone-*, --accent-*)
       └─ semantic aliases (--sea-ink, --brand, --surface, …)
            └─ shadcn/ui bridge (--background, --primary, …) and component classes
```

## 1. Base palette

Guided by the 60-30-10 principle (a guideline, not a strict ratio): dominant for
backgrounds and spacious surfaces, secondary for typography/navigation/structure, accent
selectively for primary actions and highlights.

| Token | Value | Role |
|-------|-------|------|
| `--palette-dominant` | `#f8fafc` Slate White | 60% — backgrounds, large surfaces |
| `--palette-secondary` | `#0f172a` Deep Charcoal | 30% — text, navigation, structure |
| `--palette-accent` | `#2563eb` Royal Blue | 10% — actions, focus, highlights |

## 2. Ramps

Shades derived from the anchors. Prefer these before introducing a new hue.

| Token | Value | Token | Value |
|-------|-------|-------|-------|
| `--tone-0` | `#ffffff` | `--accent-50` | `#eff6ff` |
| `--tone-50` | `#f8fafc` | `--accent-100` | `#dbeafe` |
| `--tone-100` | `#f1f5f9` | `--accent-200` | `#bfdbfe` |
| `--tone-200` | `#e2e8f0` | `--accent-300` | `#93c5fd` |
| `--tone-500` | `#64748b` | `--accent-400` | `#60a5fa` |
| `--tone-600` | `#475569` | `--accent-500` | `#3b82f6` |
| `--tone-700` | `#334155` | `--accent-600` | `#2563eb` |
| `--tone-900` | `#0f172a` | `--accent-700` | `#1d4ed8` |

In dark mode the tone ramp is remapped (`--tone-0: #020617` … `--tone-900: #f8fafc`) so the
same semantic aliases flip with the dominance inverted. The accent ramp is unchanged.

## 3. Semantic colour tokens

| Token | Light | Dark |
|-------|-------|------|
| `--bg-base` | `--tone-50` (`#f8fafc`) | `--tone-50` (`#0f172a`) |
| `--sea-ink` | `--tone-900` (`#0f172a`) | `--tone-900` (`#f8fafc`) |
| `--sea-ink-soft` | `--tone-600` (`#475569`) | `--tone-500` (`#94a3b8`) |
| `--brand` | `--accent-600` (`#2563eb`) | same |
| `--brand-dark` | `--accent-700` (`#1d4ed8`) | same |
| `--brand-light` | `--accent-50` (`#eff6ff`) | same |
| `--lagoon` | `--accent-400` (`#60a5fa`) | same |
| `--lagoon-deep` | `--accent-600` (`#2563eb`) | `--accent-300` (`#93c5fd`) |
| `--palm` | `--tone-700` (`#334155`) | `--accent-300` (`#93c5fd`) |
| `--sand` | `--tone-200` (`#e2e8f0`) | `--tone-100` (`#1e293b`) |
| `--foam` | `--tone-50` | mix of dark canvas + ink |
| `--surface` | white 74% | dark surface 82% |
| `--surface-strong` | white 90% | dark surface 94% |
| `--line` | ink 12% | ink 16% |
| `--inset-glint` | white 82% | ink 12% |
| `--kicker` | `--tone-700` | `--tone-600` |
| `--header-bg` | white 86% | canvas 86% |
| `--chip-bg` / `--chip-line` | white 80% / ink 14% | dark surface 90% / ink 22% |
| `--link-bg-hover` | white 90% | dark surface 82% |
| `--hero-a` / `--hero-b` | accent 30% / 14% | accent 18% / 12% |

`--hero-a`/`--hero-b` washes belong to marketing, welcome and login surfaces only — never
to `body` (the Flat Canvas Rule).

## 4. Status colours

Functional states that must stay recognisable; never reused as brand or decoration.
Each has a solid, an ink for text, and 10%/30% tint/line variants.

| Family | Tokens | Value |
|--------|--------|-------|
| Danger | `--danger`, `--danger-ink`, `--danger-tint`, `--danger-line` | `#c44747` / `#9f3030` |
| Warning | `--warning`, `--warning-tint`, `--warning-line` | `#c17e2a` |
| Success | `--success`, `--success-ink`, `--success-tint`, `--success-line` | `#2f7a54` / `#1d5c3d` |
| Info | `--info` | `--accent-600` |

## 5. shadcn/ui bridge

shadcn primitives consume their own variable names, mapped onto the tokens above at the end
of `styles.css` so light/dark/auto follow automatically.

| shadcn | Chafgram |
|--------|----------|
| `--background` / `--foreground` | `--bg-base` / `--sea-ink` |
| `--card` / `--popover` | `--surface-strong` |
| `--primary` / `--primary-foreground` | `--brand` / `#ffffff` |
| `--secondary` / `--secondary-foreground` | `--sand` / `--sea-ink` |
| `--muted` / `--muted-foreground` | `--foam` / `--sea-ink-soft` |
| `--accent` / `--accent-foreground` | `--brand-light` / `--sea-ink` |
| `--destructive` | `--danger-ink` |
| `--border` / `--input` | `--line` |
| `--ring` | `--lagoon-deep` |
| `--chart-1…5` | accent 600, accent 400, tone 900, tone 600, tone 200 |
| `--radius` | `0.75rem` |

A `.dark` compatibility block mirrors the dark palette for primitives that toggle a class;
the app itself selects themes with `data-theme`.

## 6. Curated theme variants

`data-theme="github-dark | one-dark-pro | vscode-dark | monokai"` keeps each theme's own
identity by overriding primitives; the shared dark block derives the rest with
`color-mix`. They intentionally diverge from the base palette.

| Theme | Canvas | Ink | Accent (`--brand`) |
|-------|--------|-----|--------------------|
| `github-dark` | `#0d1117` | `#e6edf3` | `#238636` |
| `one-dark-pro` | `#282c34` | `#abb2bf` | `#e06c75` |
| `vscode-dark` | `#1e1e1e` | `#d4d4d4` | `#4fc1ff` |
| `monokai` | `#272822` | `#f8f8f2` | `#f92672` |

The `/watch` surface (`.watch-theater`) is always dark regardless of theme and mirrors the
dark tone mapping locally.

## 7. Radius

`--radius` is `0.75rem`; Tailwind steps derive from it in `@theme inline`:

| Utility | Token | Formula |
|---------|-------|---------|
| `rounded-sm` | `--radius-sm` | `calc(var(--radius) * 0.6)` |
| `rounded-md` | `--radius-md` | `calc(var(--radius) * 0.8)` |
| `rounded-lg` | `--radius-lg` | `var(--radius)` |
| `rounded-xl` | `--radius-xl` | `calc(var(--radius) * 1.4)` |
| `rounded-2xl` | `--radius-2xl` | `calc(var(--radius) * 1.8)` |
| `rounded-3xl` | `--radius-3xl` | `calc(var(--radius) * 2.2)` |
| `rounded-4xl` | `--radius-4xl` | `calc(var(--radius) * 2.6)` |

The app also uses `rounded-full` for pills, avatars and primary buttons.

## 8. Typography

| Token | Value | Use |
|-------|-------|-----|
| `--font-sans` | Manrope, ui-sans-serif, system-ui | Body and UI |
| `--font-heading` | Fraunces, Georgia, serif | Display/headings (`.display-title`) |
| `--font-sans` (`html[lang="ja"]`) | Hiragino Kaku Gothic ProN, Yu Gothic, Meiryo, Noto Sans JP, … | Japanese UI |

Geist Variable is bundled via `@fontsource-variable/geist` for shadcn primitives. Manrope
and Fraunces load from Google Fonts (self-hosting is required for air-gapped installs).
Type sizes are Tailwind utilities, not tokens.

## 9. Rules

- Reference tokens (`var(--…)`) in components; never hardcode hex.
- Need a new value? Add a token derived from the anchors first; document it here.
- Additional shades are allowed for charts, data visualisation, status and illustrations
  when a component needs them, as long as they do not conflict with the identity.
- Contrast and accessibility outrank palette proportions.
- Colours inside data-URI SVGs and canvas cannot read CSS variables; they use the
  TypeScript mirror in [`frontend/src/lib/palette.ts`](../frontend/src/lib/palette.ts),
  which must stay in sync with the ramps above.
