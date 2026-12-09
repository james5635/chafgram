# Chafgram — Design

> How Chafgram looks, feels, and behaves. This document defines the design system for the
> product UI (the `frontend/` app). It is grounded in the visual language already present in
> the codebase and extends it for the full product. Decisions not covered here should be
> made to be consistent with this document, then added to it.
>
> **Status & related docs.** This is the *system* (tokens, principles, components). The
> screen-by-screen contracts — wireframes plus what/where/how for every control — live in
> [`docs/web-ui.md`](docs/web-ui.md) (responsive web: desktop, tablet and mobile screens) and
> [`docs/mobile-app-ui.md`](docs/mobile-app-ui.md) (future native app proposal). Where this
> doc names a concrete value, that value is the one currently in `frontend/src/styles.css`;
> proposals are marked *(proposal)*. Member surfaces are implemented; admin surfaces are
> still mocked.

## 1. Design intent

Chafgram is a private social platform for companies. Its design must do two jobs at once:

1. **Feel like a place people want to be** — warm, organic, calm; the polish of a modern
   consumer social app, not the beige austerity of enterprise software.
2. **Reassure the buyer** — companies trust what looks deliberate, stable, and under
   control. No gimmicks, no dark patterns, no growth-hack chrome.

The member UI follows the supplied web references: a pale blue canvas, white surfaces,
navy text, and clear brand blue for actions. Fraunces display type and Manrope UI type keep
the interface calm and human; subtle blue shadows and soft corners provide depth without
making every surface feel like a floating card.

**One line:** *calm, clear, human — the internal social space that feels like a well-kept
harbor, not a public square* — with brand blue as the signal of "you can act here."

## 2. Principles

1. **Calm over loud.** Generous spacing, low-contrast surfaces, a clean canvas. Attention is
   earned by content, not by colour or motion.
2. **Editorial, not corporate.** Fraunces gives headlines a literary, considered voice; the
   app should not whisper "mandatory training."
3. **One idea per screen.** Every view has a single primary action or a single reading
   focus; secondary actions recede.
4. **Depth through light, not lines.** Surfaces are separated by translucency, a hairline,
   and soft shadow — never by heavy borders or boxes.
5. **Blue means action.** Brand blue marks the one thing you can do on a surface: the
   primary button, the active nav item, a link, an unread badge. Everything else is ink or
   neutral. See the **Blue Means Action Rule** (§5).
6. **Motion is tidal.** Gentle, decelerating, brief. Nothing bounces; nothing snaps.
7. **Accessible by default.** 4.5:1 text contrast, visible focus, reduced-motion support,
   keyboard-navigable everything.
8. **Light and dark are equal citizens.** Dark mode is not an inversion; it is a
   re-lit scene (see §6).

## 3. Voice & copy

- Plain, warm, direct. Short sentences. No exclamation marks unless celebrating something
  real.
- Address the member as "you"; refer to the company as "your company" / "your workspace".
- Admin copy is precise and action-oriented ("Deactivate member", "Export members").
  Member copy is conversational ("Share something with your workspace").
- Errors say what happened and what to do next; never a bare code without a path forward.
- Empty states invite action ("Nothing here yet — be the first to post") rather than
  apologizing.
- UI copy for the shipped screens is enumerated in [`docs/web-ui.md`](docs/web-ui.md)
  Parts II–III (§11–§12 desktop/tablet, §14–§15 mobile web).

## 4. Typography

| Role | Typeface | Source | Usage |
|------|----------|--------|-------|
| Display / headings | **Fraunces** (variable, `opsz` 9–144, weights 500/700) | Google Fonts | Page titles, hero lines, editorial moments |
| Body / UI | **Manrope** (400–800) | Google Fonts | Everything else: nav, body, buttons, labels, captions |
| Code | system monospace stack | — | Inline `code`, only inside docs-like contexts |

Geist Variable is installed via `@fontsource-variable/geist` for shadcn-style
primitives in `src/components/ui/`; it is not the UI typeface — Manrope remains
the default (`--font-sans` in `styles.css`).

Rules:

- Display (`Fraunces`) is for short, high-impact lines only. Never body text, never UI
  labels.
- Body text is Manrope 400/500; emphasis is 600/700; buttons 700; kickers 700 uppercase
  with `0.16em` tracking at `0.69rem`.
- Scale (fluid where possible): kicker `0.69rem` · caption `0.75rem` · body `1rem` ·
  lead `1.125–1.25rem` · h2 `~1.25rem` · h1 `clamp(2.25rem, 4vw + 1rem, 3.75rem)` with
  `line-height ≈ 1.02–1.05`.
- `.display-title` (repo utility class) applies the serif; use it for h1-level moments.
- Link colour is `inherit` globally — components own their text colour. Never rely on the
  UA/default underline; make interactive text distinguishable by weight or colour.

## 5. Color system

**The 60-30-10 principle.** Colour is organised in three roles, weighted roughly
60/30/10. It is a design guideline, not a mathematical requirement: hierarchy, contrast
and the component's purpose decide the final distribution.

| Role | Anchor | Where it goes |
|------|--------|---------------|
| Dominant | `#F8FAFC` Slate White | Backgrounds and spacious surfaces: page canvas, cards, sheets, dialogs |
| Secondary | `#0F172A` Deep Charcoal | Typography, navigation, borders and structural elements; dark media surfaces |
| Accent | `#2563EB` Royal Blue | Selectively: primary actions, interactive elements, focus ring, important highlights |

The anchors are declared once in `frontend/src/styles.css` as `--palette-dominant`,
`--palette-secondary`, `--palette-accent`; the `--tone-*` and `--accent-*` ramps derive
from them. They are the base palette: prefer these shades and the semantic tokens before
introducing a new hue. Additional shades are allowed when a component needs them (charts,
data visualisation, status indicators, illustrations) as long as they do not conflict
with the visual identity.

Keep sufficient contrast and accessibility at every step. Use the semantic status tokens
for success, warning, error and informational states instead of raw palette colours.

Dark mode keeps the roles and inverts the dominance: Deep Charcoal becomes the canvas,
Slate White returns as the ink, and Royal Blue stays the accent.

Tokens are CSS custom properties on `:root` (light) and the `data-theme` blocks
(explicit dark), plus a `prefers-color-scheme` fallback for `auto`. Use token names, never
raw hex, in components.

### Light (default)

| Token | Value | Role |
|-------|-------|------|
| `--palette-dominant` | `#f8fafc` | 60% anchor — Slate White |
| `--palette-secondary` | `#0f172a` | 30% anchor — Deep Charcoal |
| `--palette-accent` | `#2563eb` | 10% anchor — Royal Blue |
| `--brand` | `var(--accent-600)` (`#2563eb`) | **Primary interactive** — filled buttons, active nav, unread badges, focus |
| `--brand-dark` | `var(--accent-700)` (`#1d4ed8`) | Brand hover/active state; link text |
| `--brand-light` | `var(--accent-50)` (`#eff6ff`) | Active nav wash, subtle brand surfaces |
| `--sea-ink` | `var(--tone-900)` (`#0f172a`) | Primary text |
| `--sea-ink-soft` | `var(--tone-600)` (`#475569`) | Secondary text, icons |
| `--lagoon` | `var(--accent-400)` (`#60a5fa`) | Supporting blue — focus washes and highlights |
| `--lagoon-deep` | `var(--accent-600)` (`#2563eb`) | Strong supporting blue |
| `--palm` | `var(--tone-700)` (`#334155`) | Deep neutral for kickers |
| `--sand` | `var(--tone-200)` (`#e2e8f0`) | Pale neutral |
| `--foam` | `var(--tone-50)` (`#f8fafc`) | Near-white cool surface |
| `--bg-base` | `var(--tone-50)` (`#f8fafc`) | Page background (60%) |
| `--surface` | `rgba(255,255,255,0.74)` | Card fill (translucent) |
| `--surface-strong` | `rgba(255,255,255,0.9)` | Elevated card fill |
| `--line` | `rgba(15,23,42,0.12)` | Hairline borders |
| `--kicker` | `var(--tone-700)` (`#334155`) | Eyebrow text |
| `--header-bg` | `rgba(255,255,255,0.86)` | No global header (token retained) |
| `--chip-bg` / `--chip-line` | `rgba(255,255,255,0.8)` / `rgba(15,23,42,0.14)` | Pills, brand chip |
| `--hero-a` / `--hero-b` | `rgba(96,165,250,0.3)` / `rgba(37,99,235,0.14)` | Background washes (marketing/welcome only — see below) |
| `--inset-glint` | `rgba(255,255,255,0.82)` | Inner top highlight on shells |

### Dark

Dark keeps the roles with the dominance inverted: the canvas is Deep Charcoal and the
ink is Slate White.

| Token | Value | Role |
|-------|-------|------|
| `--bg-base` | `#0f172a` | Page background (60% canvas) |
| `--sea-ink` | `#f8fafc` | Primary text (30% ink) |
| `--sea-ink-soft` | `#94a3b8` | Secondary text |
| `--lagoon` | `var(--accent-400)` (`#60a5fa`) | Supporting blue |
| `--lagoon-deep` | `var(--accent-300)` (`#93c5fd`) | Strong supporting blue |
| `--palm` | `var(--accent-300)` (`#93c5fd`) | Lifted blue for kickers |
| `--sand` / `--foam` | `#1e293b` / `color-mix(#0f172a 92%, #f8fafc 8%)` | Cool, near-black surfaces |
| `--surface` / `--surface-strong` | `rgba(30,41,59,0.82)` / `rgba(30,41,59,0.94)` | Cards |
| `--line` | `rgba(248,250,252,0.16)` | Hairline |
| `--kicker` | `#cbd5e1` | Eyebrow text |
| `--header-bg` | `rgba(15,23,42,0.86)` | No global header (token retained) |
| `--chip-bg` / `--chip-line` | `rgba(30,41,59,0.9)` / `rgba(248,250,252,0.22)` | Pills |
| `--hero-a` / `--hero-b` | `rgba(96,165,250,0.18)` / `rgba(37,99,235,0.12)` | Background washes |
| `--inset-glint` | `rgba(248,250,252,0.12)` | Inner highlight |
| `--brand` / `--brand-dark` / `--brand-light` | `#2563eb` / `#1d4ed8` / `#eff6ff` | Accent stays Royal Blue; see §14 for the dark link-contrast follow-up |

### Background construction

The shipped member app uses a **flat, clean canvas**: `body` is `#f8fafc` in light and
`#0f172a` in dark, with no aurora and no blueprint grid. Depth comes from the shells, not
from wallpaper. The ambient radial washes (`--hero-a` / `--hero-b`) and `body::before` /
`body::after` effects belong to **marketing, welcome, and login** surfaces only — add them
locally to those surfaces, do not restore them globally. *(The starter template originally
applied them to `body`; that was removed when the member UI was built.)*

**The Flat Canvas Rule.** Member screens are flat at rest. If a surface needs atmosphere,
scope the gradient to that component — never to `body`.

### Status colors

Semantic colours are additions to the base palette for states that must be recognisable,
and are defined as tokens so every screen uses the same values:

| Token | Value | Use |
|-------|-------|-----|
| `--danger` / `--danger-ink` | `#c44747` / `#9f3030` | Errors, destructive text and icons |
| `--danger-tint` / `--danger-line` | 10% / 30% of `--danger` | Error alert fills and borders |
| `--warning` | `#c17e2a` | Warnings |
| `--warning-tint` / `--warning-line` | 10% / 30% of `--warning` | Warning alert fills and borders |
| `--success` / `--success-ink` | `#2f7a54` / `#1d5c3d` | Success confirmations |
| `--success-tint` / `--success-line` | 10% / 30% of `--success` | Success alert fills and borders |
| `--info` | `var(--accent-600)` | Informational accents |

Status UI uses tinted backgrounds at ~10% alpha with matching 30% alpha borders rather
than solid fills; status colours are never reused as brand or decorative colours.

### Color hierarchy

**The 60-30-10 principle guides the hierarchy.** Accent blue marks the primary action on
a surface — filled button, active nav item, link, or unread badge. Keep it selective: if
everything is blue, nothing is. Secondary charcoal carries text and structure; Slate
White carries surfaces. Pages may adapt their distribution to their purpose (a video
player is allowed to be mostly dark; a data screen may need many hues), but they never
introduce colours that fight the identity. Never use blue for static text or decoration.

Media and content colours (the story overlay text palette, generated placeholder
gradients, theme-preview swatches) are data rather than UI chrome: inline SVG and
data-URI strings may not read CSS variables, so `src/lib/palette.ts` mirrors the ramps
for them. Keep those mirrors in sync with the tokens instead of inventing new hues.

## 6. Theming

- Modes: **light · dark · auto** (system). Persisted in `localStorage["theme"]`; resolved
  before paint by the inline `THEME_INIT_SCRIPT` in `__root.tsx` (no FOUC).
- `data-theme="light|dark|github-dark|one-dark-pro|vscode-dark|monokai"` on `<html>`
  selects an explicit theme; absent + `prefers-color-scheme` drives auto (Light or the
  default Dark, never a variant). `colorScheme` is set on the root for form
  controls/scrollbars.
- `ThemePicker.tsx` lists Auto, Light, Dark, GitHub Dark, One Dark Pro, VS Code Dark+ and
  Monokai; the choice persists in `localStorage["theme"]` and syncs across tabs.
- **Language:** `en` (default) or `ja`, stored per user and selected in Settings between
  Appearance and Notifications. Typed `en`/`ja` dictionaries and `useI18n().t()` cover
  every frontend string; `<html lang>` is set before paint and updated on change. Backend
  when a non-English language is stored, the pre-paint script hides content until the
  provider applies it on mount, so no English markup flashes first; backend
  errors carry `extensions.code`, mapped to localized messages with a classification
  fallback. Japanese uses a system CJK font stack; an offline-bundled font is still needed
  for air-gapped installs.
- Every new component must be tested in light, dark, auto and one curated dark variant; dark is a re-light, not a filter.

## 7. Layout & composition

- **Content column:** `.page-wrap` — `min(1080px, 100% - 2rem)`, centered. Wide canvases
  (tables, video grids) may extend to 1280px as `.demo-page-wide` does.
- **App shell (web):** three columns — a fixed `w-64` left rail (`LeftRail`), a fluid content
  column offset by `pl-64` / collapsed `pl-16`, and a `w-80` right rail (`RightRail`) shown at `lg` and up.
- **Left rail:** brand chip + "Chafgram" wordmark with the collapse toggle right-aligned;
  collapsed, the brand disappears and only the expand icon remains. Nav links Home · Search ·
  Explore · Messages · Notifications · Profile, with no unread badges in the rail;
  the user chip at the bottom. Active item uses `--brand-light` background
  + `--brand-dark` text; inactive uses `--sea-ink-soft`.
- **Right rail:** Who to follow · Trending · Join card. Hidden below `lg` so the feed stays
  readable on tablet.
- **Mobile shell:** the same collapsible left rail as desktop with single-column content,
  44px+ targets and safe-area insets. This is the **mobile web** shell —
  see [`docs/web-ui.md`](docs/web-ui.md) Part III; the native app shell is proposed in
  [`docs/mobile-app-ui.md`](docs/mobile-app-ui.md) §3.
- **Shells:** `.island-shell` — 1px `--line` border, `165deg` gradient from
  `--surface-strong` to `--surface`, inner `--inset-glint` top highlight, two-layer soft
  blue shadow, `blur(4px)`. Corner radii: screen shells `0.75rem`; nested cards `0.75rem`.
- **Spacing rhythm:** 4/8 base; section gaps 2rem (`mt-8`); shell padding 1.5rem → 2.5rem
  responsive; page gutters 1rem.
- **Hero pattern:** eyebrow kicker → display-title (max ~3xl lines) → lead paragraph →
  pill-shaped CTA row (primary brand pill; secondary ghost pill). Two ambient radial
  glows clipped inside the shell (`-left-20 -top-24` style), pointer-events none — welcome
  and login only.
- **Feature grids:** 2×2 on `sm`, 4-up on `lg`; each cell an `.island-shell.feature-card`
  with hover lift (`translateY(-2px)`) and lagoon border-mix.

## 8. Components

All UI is **shadcn/ui**: primitives live in `frontend/src/components/ui/` (added with the
shadcn CLI and the `shadcn` AI skill) and are composed into screens. No custom primitive
may be written when a shadcn or registry component fits; a bespoke component is allowed
only when mandatory, with the reason recorded in the spec.
Shadcn is themed through Chafgram's tokens in `src/styles.css` (shadcn CSS variables map to
`--brand`, `--lagoon`, `--surface`, `--line`, …), so the look below is unchanged. The only
app-level wrappers are `BusyOverlay`, `BootSkeleton` and `AppShell`; `docs/web-ui.md` §5
records their compositions.

| Component | shadcn composition / spec |
|-----------|---------------------------|
| Brand chip | TanStack `Link` + `--chip-line`/`--chip-bg` pill; rail mark is a `h-8 w-8 rounded-full bg-[var(--brand)]` disc with a white "C" |
| Nav link (rail) | `Link` in the `LeftRail` wrapper; active `bg-[var(--brand-light)] text-[var(--brand-dark)]`, inactive `--sea-ink-soft`; no unread badge in the rail |
| Button | `ui/button` — themed `cva` variants: `default` = brand pill (`--brand`, white text, brand shadow), `lagoon` = tinted login CTA, `outline`/`ghost`/`secondary` for quieter actions; sizes `sm`/`default`/`icon` preserve touch targets. Links use `buttonVariants()` directly |
| Card / post | `ui/card` — its themed base carries `.island-shell` (1px `--line`, 165deg `--surface-strong`→`--surface`, inset glint, two-layer shadow, blur(4px), radius `0.75rem`); full `CardHeader`/`CardTitle`/`CardContent`/`CardFooter` composition |
| Composer | `Card` + `FieldGroup`/`Field`, `Textarea`, `InputGroup` file controls, `ToggleGroup` visibility (default Public), `Button` Post; `Dialog` when embedded in ComposerPost |
| Dialog / menus / tabs | `Dialog`/`DialogContent`/`DialogTitle` for the composer, lightbox and `EditProfileDialog` (profile editing, FR-2.1: full-screen below `sm`, `island-shell` on desktop); `DropdownMenu` for AccountMenu; `Tabs`/`TabsList`/`TabsTrigger` for notification filters; `Separator` for dividers |
| BusyOverlay *(thin wrapper)* | shadcn `Spinner` on the themed `surface-strong` surface; `aria-hidden`, `absolute inset-0 z-10` over a `relative aria-busy` root, content subtree `inert`, `sr-only role="status" aria-live="polite"` sibling outside that root; driven by `useBusy` |
| Boot skeleton *(thin wrapper)* | Route-aware `Skeleton` blocks from `location.pathname` — feed, explore grid, messages two-pane, list, profile, form, search, generic; no fake content, no spinner; shown by `BootGate` while `booted === false` |
| Avatar | `ui/avatar` — `Avatar`/`AvatarImage`/`AvatarFallback`; one **white** initial (`--primary-foreground`) on a pseudo-random solid colour from the username (`hsl(hue 60% 28%)` from the FNV-1a hash, full 360° hue range, ≥ 5:1 contrast at every hue in both themes), sizes via `size-*` classes. `AvatarImage` stays mounted and the fallback owns the accessible name until the image loads; the URL is the viewer-bound `Member.avatarUrl` the backend signs (≥1h TTL, stable for 5-minute cache buckets so refresh shows the image immediately) |
| Input / Badge / Alert / Empty | `ui/input`, `ui/input-group`, `ui/badge`, `ui/alert`, `ui/empty` with tokens (no raw hex in primitives) |
| Search directory | `/search` shows the paginated member directory on mount (`memberDirectory`, keyset by username, "Load more" while `nextCursor`); the sticky `InputGroup` search filters the same list in place; deactivated rows are plain "Deactivated member" text, suspended rows keep identity with a `Badge` and disabled follow `Button` |
| Follow button | `Button` variants, optimistic follow/unfollow with rollback; no overlay; `disabled` for suspended members fires nothing |
| Progress / chat | `ui/progress` for real upload percentages only; `MessageScroller` + `Message`/`Bubble` for the messages thread |
| Stories | `StoriesTray` (horizontal rings, unseen gradient vs `--line`, opens by member id so a refetch cannot switch the viewer), `StoryViewer` (shadcn `Dialog` full-screen player, segmented progress, tap/swipe/keyboard, swipe-up DM reply, six reactions, share, report, author viewer list, image timer and video pause together, reduced-motion videos stay manual, workspace-configurable pace), `StoryShareCard` (DM reference: author + `/story/$storyId` link or expired label), `HighlightsRow` + `EditHighlightDialog` (profile rings, replay without expiry, title/cover/delete), `/archive` (author-only month calendar, day sheet, read-only replay, views/replies/shares/exits), `CreateStoryDialog` (one image or video per story, camera capture input, `StoryEditor` with text/drawing/location/mention/hashtag overlays, real upload progress, waits for video processing, save-to-device, audience picker with Followers / Close friends / Custom / Only me; a failed create keeps the selection for retry), `CloseFriendsManager` (Settings → Privacy persistent list with search, add, remove), `StoryOverlayLayer` (shared DOM text/stickers + SVG strokes renderer used by editor and viewer) |
| Toast | `ui/toast` (Base UI) with the `Toaster` provider mounted in `__root.tsx`; bottom-center, `surface-strong`, `--line` border, auto-dismiss 4s — used for "Profile updated" on save (FR-2.1) |

Per-component what/where/how detail lives in [`docs/web-ui.md`](docs/web-ui.md) Part I §5 for web and
[`docs/mobile-app-ui.md`](docs/mobile-app-ui.md) §7 for the native equivalent.

## 9. Motion

- **Entrance:** `.rise-in` — 700ms `cubic-bezier(0.16,1,0.3,1)`, `translateY(12px) + fade`,
  staggered ~90ms per sibling.
- **Hover/press:** 180ms `ease` on background/color/border/transform; lifts ≤ 2px.
- **Nav active state:** instant pill background/colour change (no sliding underline in the
  rail pattern); the legacy `.nav-link` underline remains for horizontal top-nav contexts.
- **Global:** interactive elements transition `background-color, color, border-color,
  transform` 180ms ease (see `styles.css` catch-all).
- **Rules:** no springs/bounce; no parallax; durations ≤ 700ms; everything must respect
  `prefers-reduced-motion: reduce` (disable `rise-in`, keep only instant state changes).
  Infinite motion (spinners, pulsing dots) only for genuinely indeterminate states.
- **Loading pattern mapping:** each loading state has one specified UI pattern. Use
  `sand`/`foam` skeleton screens for feed, search results, profile content, notification lists,
  conversation/message lists, and comment queries. Use optimistic UI for post like/unlike and
  comment submission. Use a regional loading overlay for login, post submission from either
  composer, and sending a message. Use a spinner for Mark all notifications read. Use a
  progress bar for media upload only when real progress is reported; never guess a percentage.
  Automatic work such as marking a conversation read gets no loading pattern. Don't layer a
  second loading pattern onto these same states. Initial boot on a protected route (page
  refresh while the silent auth refresh is pending) uses a route-aware `BootSkeleton` —
  a `sand`/`foam` skeleton shaped for the current screen, never a spinner or action overlay;
  public routes render immediately with no skeleton. See §10 for overlay accessibility details
  and `docs/web-ui.md` for the screen mapping.
- **Regional loading overlays:** keep the affected region as small as practical, use a
  `--surface-strong` surface with a short `animate-spin` ring and action-specific label, and
  apply `motion-reduce:animate-none`. Do not use overlays for content queries. See §10 for
  accessibility details.

## 10. Accessibility

- Text contrast ≥ 4.5:1 (tokens above satisfy this on their intended surfaces); large
  display type ≥ 3:1.
- Visible focus: 3px `--lagoon` 24% ring on legacy inputs; 3px `--brand` 24% ring on new
  inputs; equivalent `:focus-visible` outline on all interactive elements — never
  `outline: none` without a replacement.
- Icons that carry meaning have `aria-label` (e.g. the theme picker announces the current theme);
  decorative icons `aria-hidden`.
- Touch targets ≥ 44px on mobile; nav wraps to a second row at ≤ 640px where a horizontal
  nav is used.
- Colour is never the only signal (status pills pair tint + text; unread pairs badge + text).
- **Busy regions:** the `relative` region root carries `aria-busy`, its content subtree is
  `inert` while busy so pointer and keyboard input cannot reach it, and controls are
  `disabled`. The visual overlay is `aria-hidden` and sits outside the inert subtree. The
  wait is announced by a permanently mounted `sr-only` sibling of the busy root with
  `role="status" aria-live="polite"` and the action label: as a descendant of `aria-busy`
  the live region could be ignored until the root stops being busy — by which point the
  overlay is removed.
- Reduced motion honored (§9). Document language tracks the selected UI language (`en`/`ja`).

## 11. Iconography & imagery

- Stroke icons, 1.5px, round caps/joins; 16–24px grid; currentColor.
- Avatars: circular, `--line` ring; without an image, show **one white** uppercase initial
  (`--primary-foreground`) from the display name on a pseudo-random solid colour derived
  from the **username** — `hsl(hue 60% 28%)` with the hue from the FNV-1a hash (computed
  in `src/lib/avatar.ts`, not a token: the space is unbounded). The fixed
  saturation/lightness keep ≥ 5:1 contrast at every hue in both themes; renaming
  yourself changes the letter, not the colour. Sizes 24/32/40/56. Do not point `src` at
  a placeholder file that does not exist — omit `src` so the initial renders.
- Imagery (video thumbnails, post media) is always user content; the UI never fabricates
  stock photography. Placeholders are inline SVG gradients or tonal lagoon/sand fills with
  a centred glyph (`src/lib/placeholders.ts`), never remote URLs that render blank offline.

## 12. Do / Don't

**Do**
- Reach for tokens; add a new token before adding a new raw value.
- Use brand blue for the one primary action on a surface (§5 Blue Means Action Rule).
- Keep shells floating on the flat canvas; let content breathe.
- Use kickers + display type to establish hierarchy on every new surface.
- Test every component in light, dark, and auto.

**Don't**
- Don't paint blue onto static text or decoration; it is an action signal.
- Don't use pure black/white (`#000`/`#fff`) text; use `--sea-ink` / `--foam`.
- Don't stack heavy shadows or borders; if a divider is needed, `--line` hairline only.
- Don't restore the starter aurora/grid to `body` (§5 Flat Canvas Rule).
- Don't use Fraunces below ~1.25rem.
- Don't animate layout properties (width/height/top); transform and opacity only.
- Don't put admin-only jargon in member-facing copy.
- Don't rely on external image URLs for mock UI; generate local SVG placeholders.

## 13. Applying this to the product (current state)

The member-facing UI is implemented in `frontend/src/` as UI-only screens (mock data, no
backend connection). It follows this system as follows:

1. **Shell → app shell (done).** Fixed left rail with the brand row and collapse toggle +
   content column + optional right rail on web and mobile. `AppShell` provides the shared
   rail/offset. The rail ends with a user chip; there is no global footer.
2. **Feed (done).** Composer with Public/Private selector + reverse-chronological public post cards in `.island-shell` cards;
   long videos play inline in the card; short videos (≤ 60 s) open the immersive watch view at `/watch` (done 2026-12-05).
3. **Explore / Profile / Notifications / Messages (done).** Explore shows public photo posts
   from all members with real signed images and no Suggested Topics panel; Profile has a cover
   banner with About/Skills panels; Notifications has type tabs;
   Messages is a two-pane list + thread.
4. **Compose (done).** Posting happens in the home feed's composer modal; there is no
   dedicated `/compose` route. Upload progress shows inline during media transfer.
5. **Auth / landing (done).** `/welcome` is a full-viewport marketing card with its own nav,
   hero, and illustration; `/login` is a password-only form (username or email) floating on a
   full-screen photo with a translucent card. Both use
   the ambient hero treatment scoped to those pages (app chrome hidden).
6. **Admin console (done).** `/admin` keeps the same tokens in a denser layout with
   `.demo-table` patterns: members, reports, audit log, login images and workspace
   durations. Clearly separated from member surfaces.
7. **Empty/loading/error states** follow §8; skeletons use `sand`/`foam` shimmer, never
   spinners for content regions. Indeterminate action overlays use the token surface +
   spinner instead (§8–§10), for explicit user mutations only.
8. **What stays:** the token set, the flat canvas, `island-shell`, `rise-in`, theme picker,
   Fraunces/Manrope pairing — these are the brand.

Screen contracts: [`docs/web-ui.md`](docs/web-ui.md) and [`docs/mobile-app-ui.md`](docs/mobile-app-ui.md).

## 14. Open questions

1. ~~Watch experience: vertical shorts vs. 16:9 inline player vs. both.~~ **Resolved 2026-12-05:** both — vertical shorts theater at `/watch`, 16:9 inline player for long videos in the home feed.
2. Brand mark for Chafgram (the rail's white "C" disc is a placeholder); favicon/app icons.
3. Whether the marketing/landing page (if any) shares this system or gets its own.
4. Density preference for admin tables and data-heavy views.
5. ~~Dark-mode watch view: pure `--bg-base` or lifted surface for the theater.~~ **Resolved 2026-12-05:** always-dark theater — `.watch-theater` scopes the dark tokens locally; overlay text uses those tokens.
6. **Dark-mode brand link contrast.** `--brand*` tokens are currently mode-agnostic;
   `--brand-dark` (`#1d4ed8`) on a dark surface is low contrast for link text. Introduce a
   lifted `--brand-link` token for text links in dark mode (keep `--brand` for filled
   buttons, whose white text needs the deeper blue), then migrate `text-[var(--brand-dark)]`
   usages. *(Resolved in doc as follow-up; not yet in code.)*
7. Legacy `.demo-input` still uses a lagoon focus ring while new inputs use brand — migrate
   the utility to `--brand` for consistency.

---

*Related:* [`product.md`](product.md) · [`docs/web-ui.md`](docs/web-ui.md) ·
[`docs/mobile-app-ui.md`](docs/mobile-app-ui.md) · [`docs/architecture.md`](docs/architecture.md)
