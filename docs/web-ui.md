# Chafgram — Responsive Web UI Specification

> Complete UI specification for the Chafgram member-facing **web** app on every screen.
> This document is the single source of truth for **what** each UI component is, **where** it
> appears, and **how** it is built (tokens, markup structure, variants, states).
>
> It has two screen tracks — **desktop / tablet web** (Part II) and **mobile web** (Part III) —
> over shared foundations (Part I) and a responsive behavior matrix (Part IV). The native
> mobile app is specified separately in [`mobile-app-ui.md`](mobile-app-ui.md).
>
> Grounded in [`design.md`](design.md), FR/BR docs, and [`architecture.md`](architecture.md).
> Implemented in `frontend/src/` (TanStack Start + Tailwind v4).
>
> **shadcn-first:** all UI uses shadcn/ui primitives from `frontend/src/components/ui/` or
> added with the shadcn CLI. Load the `shadcn` AI skill (`.agents/skills/shadcn/SKILL.md`)
> before UI work, search registries with `pnpm dlx shadcn@latest search`, and compose
> primitives — never invent a component when a shadcn or registry component exists.
> Bespoke components are allowed only when mandatory, with the reason recorded in the spec.
> The component index below records the shadcn compositions used across screens.

---

## Part I — Shared web foundations

### 1. Reference update — 7-screen set

The reference image (`.tmp/web-ui.webp`) was expanded to seven screens. The earlier
single-feed reference is still accurate for the home feed; everything below is **new or
changed** and is implemented in `frontend/src/`.

| Screen | What changed / added |
|--------|----------------------|
| **Landing** (`/welcome`) | Full-page colour chapters with a plain nav (Home · Explore · About anchor, "Sign In" link + "Get Started" button), a two-ink hero statement "Connect. Share. Belong.", a self-hosted privacy chapter, an interactive product chapter (Feed / Stories / Watch / Messages previews), a closing CTA chapter and a tile footer with the wordmark at full width. There is no app shell. |
| **Home feed** (`/`) | Unchanged layout; the top card is now a **post prompt** (avatar + "What's on your mind?", no Post button) that opens the composer in a **modal dialog**; the left rail ends with a **user chip** (avatar + name + `@handle` + chevron) instead of a Create Post button. |
| **Explore** (`/explore`) | Grid of **public photo posts** from all members (followed or not) with real signed images; static tab pills, no Suggested Topics panel. |
| **Profile** (`/profile/:username`) | Added a **cover photo** banner with an overlapping avatar (real image via the signed `Member.avatarUrl`, initials fallback), Edit Profile button below the cover on your own profile (`/profile/me`), stats row, Posts/Replies/Media/Likes tabs; right rail has **About** (live location, link, joined date) and **Skills** panels. **Edit Profile** opens a modal dialog (full-screen below `sm`) for display name, bio, avatar, location, link and skills; saving shows a "Profile updated" toast. |
| **Messages** (`/messages`) | Now a **two-pane** screen: conversation list with a working search box on the left, chat thread with header, message bubbles, and composer on the right. The legacy `/messages/:conversationId` URL redirects to `/messages` — the thread lives in the right pane. |
| **Notifications** (`/notifications`) | Added **tabs** (All · Likes · Comments · Follows · Mentions); items show actor avatars, action text, a Follow button or thumbnail, and unread dots. |

New shared component: **`AppShell`** (`src/components/AppShell.tsx`) wraps every authenticated
screen with `LeftRail` + the `lg:pl-64` content offset, optionally with a right rail.

---

### 2. Design tokens (web)

All values are CSS custom properties from `design.md` §5 in
`frontend/src/styles.css`. Use tokens, never raw hex.

**The 60-30-10 principle:** dominant `#F8FAFC` Slate White for backgrounds and spacious
surfaces, secondary `#0F172A` Deep Charcoal for typography, navigation and structure,
accent `#2563EB` Royal Blue used selectively for primary actions and highlights. It is a
guideline, not a strict requirement — prioritise hierarchy, usability, contrast and
accessibility, and adapt the distribution to the page's purpose. Additional shades are
fine for charts, data visualisation, status indicators and illustrations. Dark mode keeps
the roles with the dominance inverted. The anchors are `--palette-dominant` /
`--palette-secondary` / `--palette-accent`; ramps are `--tone-*` and `--accent-*`.

| Role | Token | Value | Use |
|------|-------|-------|-----|
| Primary text | `--sea-ink` | `#0f172a` (light) / `#f8fafc` (dark) | Body, headings, labels (30%) |
| Secondary text | `--sea-ink-soft` | `#475569` / `#94a3b8` | Captions, metadata, inactive nav |
| Brand | `--brand` | `#2563eb` | Primary buttons, active nav, links, focus (10%) |
| Brand dark | `--brand-dark` | `#1d4ed8` | Hover/active brand states |
| Brand light | `--brand-light` | `#eff6ff` | Active nav bg, subtle brand surfaces |
| Accent | `--lagoon` | `#60a5fa` | Secondary accents |
| Brand kicker | `--palm` | `#334155` / `#93c5fd` | Eyebrow text |
| Base bg | `--bg-base` | `#f8fafc` / `#0f172a` | Page background (60%) |
| Card fill | `--surface` | `rgba(255,255,255,0.74)` / `rgba(30,41,59,0.82)` | `.island-shell` cards |
| Card fill strong | `--surface-strong` | `rgba(255,255,255,0.9)` / `rgba(30,41,59,0.94)` | Elevated cards |
| Hairline | `--line` | `rgba(15,23,42,0.12)` / `rgba(248,250,252,0.16)` | Dividers, input borders |
| Header bg | `--header-bg` | `rgba(255,255,255,0.86)` / `rgba(15,23,42,0.86)` | Unused — no global header |
| Chip | `--chip-bg` / `--chip-line` | — | Pills, brand chip |
| Link bg hover | `--link-bg-hover` | `rgba(255,255,255,0.9)` / `rgba(30,41,59,0.82)` | Ghost button hover |
| Danger | `--danger-ink` / `--danger-tint` | `#9f3030` / 10% tint | Errors, destructive actions |
| Warning | `--warning` / `--warning-tint` | `#c17e2a` / 10% tint | Warnings |
| Success | `--success-ink` / `--success-tint` | `#1d5c3d` / 10% tint | Success confirmations |
| Info | `--info` | `#2563eb` | Informational accents |

Typography (design.md §4):
- **Display/headings**: Fraunces (variable, `opsz` 9–144, weights 500/700). `line-height ≈ 1.02–1.05`. Never below ~1.25rem.
- **Body/UI**: Manrope (400–800). Body 400/500, emphasis 600/700, buttons 700, kickers 700 uppercase `0.16em` tracking `0.69rem`.
- Scale: kicker `0.69rem` · caption `0.75rem` · body `1rem` · lead `1.125–1.25rem` · h2 `~1.25rem` · h1 `clamp(2.25rem, 4vw + 1rem, 3.75rem)`.

Motion (design.md §9): `.rise-in` 700ms `cubic-bezier(0.16,1,0.3,1)`, `translateY(12px)` + fade, staggered ~90ms/sibling; hover 180ms ease; respects `prefers-reduced-motion`.

---

### 3. Screen inventory (web)

| Path | Auth | Screen | Primary action |
|------|------|--------|----------------|
| `/welcome` | No | Welcome / landing | Sign in or create an account |
| `/register` | No | Register | Open account creation (username, email, password, confirm) → auto sign-in → `/onboarding` |
| `/onboarding` | After sign-in | Profile setup | Avatar, display name, bio and skills, then the home feed (skippable) |
| `/login` | No | Login | Password sign in (username or email) on a floating translucent card over a full-screen photo (admin-managed artwork) |
| `/` | Yes | Home feed | Stories tray at the top (own + ring, + create), then the prompt card/composer and the following feed |
| Story viewer | Overlay | Full-screen stories | Segmented progress, tap zones, workspace-paced auto-advance (default 5s, video on end), pause, swipe down to close, swipe up to reply by DM, six quick reactions, share, report, author viewer list, avatar → profile, keyboard |
| Story creation | In the create dialog | One image/video from camera or gallery, overlay editor (draggable text, freehand drawing, location/mention/hashtag stickers), audience (Followers / Close friends / Custom list / Only me), save to device, share |
| Settings → Privacy | Yes | Close Friends | Search members, add, remove; the list feeds the Close friends story audience |
| Settings → Workspace | Admin | Workspace | Story expiry (1–168 h) and viewer auto-advance (2–15 s), one Save; applies workspace-wide |
| `/archive` | Yes | Story archive | Author-only month calendar of expired stories; a day sheet lists stories with Views/Replies/Shares/Exits and replays read-only from the tapped story |
| `/story/:storyId` | Yes | Story permalink | Opens the viewer for one story; expired or not-visible stories show an unavailable state |
| `/explore` | Yes | Explore | Browse For You / Following / Trending / Nearby |
| `/watch` | Yes | Watch — vertical shorts feed | Swipe / wheel / ↑↓ through shorts ≤ 60 s |
| `/watch/:postId` | Yes | Watch deep link | Opens the feed scrolled to that video |
| `/notifications` | Yes | Notifications | Read + mark activity read |
| `/admin` | Admin | Admin dashboard | Graphical dashboard, member roles/status, report queue with resolve actions, audit log, workspace durations, login images; linked from the account menu |
| `/profile/:username` | Yes | Profile | Cover + avatar, posts / replies / media / likes; edit own (cover, avatar, details) or follow others |
| Profile highlights | On profile | Highlights | Rings under the bio; tap replays all stories read-only; own rings open edit (title, cover, delete) on menu/long-press |
| `/profile/:username/followers` | Yes | Followers | List members following the profile |
| `/profile/:username/following` | Yes | Following | List members the profile follows |
| `/messages` | Yes | Direct messages (list) | Open a conversation |
| `/messages/:conversationId` | Redirect | Legacy thread URL | Redirects to `/messages` |
| `/admin/members` | Admin | Admin: members | List/search/filter/role/suspend/deactivate |
| `/admin/settings` | Admin | Admin: workspace settings | Name/slug/logo/color |
| `/admin/audit` | Admin | Admin: audit log | Filter by actor/action/target/date |
| `/admin/reports` | Admin | Admin: reports queue | Review/action/dismiss reports |

Roles: `member`, `admin`. One workspace per deployment (BR-1.1).

---

### 4. States (all screens)

| State | Treatment |
|-------|-----------|
| Content queries | Skeleton screen for feed, search results, profile content, notification list, conversation list, message history, and comment queries |
| Initial boot (page refresh on a protected route) | Route-aware skeleton screen (`BootSkeleton`); public routes render immediately with no skeleton. Not a spinner or action overlay |
| Like/Unlike | Optimistic UI |
| Comment submission | Optimistic UI |
| Login submission | Loading Overlay |
| Post creation (home Composer, after file transfer) | Loading Overlay |
| Send message | Loading Overlay |
| Mark all notifications read | Spinner |
| Media upload | Progress Bar; show the reported percentage when XHR has a computable total, otherwise show an indeterminate bar without a number |
| Automatic mark-as-read | No loading pattern |
| Empty | Empty-state pattern: kicker + one line + one action |
| Error | `.demo-alert` tinted, 1rem radius, path forward (never bare code) |
| Success | Lagoon/brand tinted confirmation; auto-dismiss toast (proposal, design.md §8) |
| Skeleton | `sand`/`foam` shimmer |

---

### 5. Component library index (what/where/how)

This section lists every reusable component type used across web screens. Each entry gives **what** it is, **where** it appears, and **how** it is constructed (classes, tokens, variants).

| Component | What | Where | shadcn composition (themed with Chafgram tokens) |
|-----------|------|-------|--------------------------------------------------|
| Brand chip | Circular brand mark + wordmark | LeftRail, Welcome, Login | TanStack `Link` + token classes; brand disc `bg-[var(--brand)]` |
| Nav link | Rail navigation item | LeftRail | TanStack `Link` inside the thin `LeftRail` layout wrapper; active state via `--brand-light` |
| Search input | People search | `/search`, `/messages` | `InputGroup` + `InputGroupAddon` + `InputGroupInput`; 250ms debounce on `/search`; Escape clears |
| Theme / language controls | Mode and locale switchers | Settings | `Button` / `ToggleGroup` + `ToggleGroupItem` with `aria-pressed` |
| Avatar | Circular profile image | Everywhere | `ui/avatar`: `Avatar`, `AvatarImage`, `AvatarFallback` (white `--primary-foreground` initial from the display name on a pseudo-random `hsl(hue 60% 28%)` background, hue hashed from the **username** over 360° — renaming keeps the colour). The image URL is the viewer-bound signed `Member.avatarUrl` the backend issues with the member payload — no per-surface fetch; the initials fallback stays until the image loads |
| Cards | Shells for all content | Every screen | `ui/card` (`Card`); its themed base carries `.island-shell` (gradient, `--line`, inset glint, soft shadow, blur, radius `0.75rem`) |
| Composer | Post creation | Home modal | `Card` + `Field`/`FieldGroup`, `Textarea`, `InputGroup` file controls, `ToggleGroup` visibility, `Button`; `Dialog` when embedded in ComposerPost |
| ComposerPost | Post prompt + composer modal | Home | `Button` prompt card + shadcn `Dialog`/`DialogContent` with `DialogTitle` |
| Post card | Feed item | Home, Explore, Profile | `Card` + `Avatar` (author image from the signed `Member.avatarUrl`, initials fallback), `Button`, `Badge`, `Separator`, `DropdownMenu`; media previews are `Button`s |
| BusyOverlay *(thin wrapper)* | Regional loading overlay | Login, Composer, message send | shadcn `Spinner` on a themed surface; keeps `aria-busy`, `inert` subtree and the `sr-only` live status sibling; driven by `useBusy` |
| BootSkeleton *(thin wrapper)* | Route-aware boot placeholder | Protected routes | shadcn `Skeleton` blocks in route-specific shapes; no fake text; rendered by `BootGate` |
| AppShell *(thin wrapper)* | Shared authenticated layout | All protected screens | `LeftRail` + offset content region; no visual primitives of its own |
| UploadProgress | Media transfer progress | Composer | `ui/progress` (`Progress`); determinate `aria-valuenow` + percentage only when XHR reports a total |
| ImageLightbox | Full-size image preview | PostCard | shadcn `Dialog`/`DialogContent`/`DialogTitle` + `Button` navigation; ←/→ and Escape supported |
| FollowButton | Optimistic follow / unfollow | Profile, lists, search | `Button` variants (`outline` / `default`, `sm`), `disabled` for suspended members; re-entry guarded, rolls back on failure |
| AccountMenu | Member chip + account popup | LeftRail bottom | shadcn `DropdownMenu` (`Trigger`/`Content`/`Item`) + `Avatar` + `Button`; items keep `aria-expanded`, menuitem roles and focus return |
| Left rail nav | Navigation | All protected screens | Thin `LeftRail` wrapper composing TanStack `Link` + `Button` + `AccountMenu`; collapse state persists in `localStorage['rail-collapsed']` |
| Messages thread | Conversation list + bubbles | `/messages` | `MessageScroller`/`Viewport`/`Content`/`Item` + `Message`/`Bubble` chat primitives; `Empty`, `InputGroup` and `Button` composer |
| Pills, badges, alerts, empty states | Small labels and feedback | Everywhere | `Badge`, `Alert`/`AlertDescription`, `Empty`/`EmptyHeader`/`EmptyTitle`/`EmptyDescription`; no hand-built equivalents |
| Tabs, toggles, separators | Notification tabs, selectors, dividers | Notifications, Settings | `Tabs`/`TabsList`/`TabsTrigger`, `ToggleGroup`, `Separator` |

All other markup is layout (`flex`, `gap-*`, page gutters) or app-specific composition;
a new custom primitive is only allowed when no shadcn or registry component fits, with the
reason recorded in the spec. The three thin wrappers above are the documented exceptions.

---

### 6. Accessibility (web)

- Contrast ≥ 4.5:1 text; large display ≥ 3:1 (`design.md` §10).
- Visible focus: 3px `--lagoon` 24% ring on inputs; `:focus-visible` outline on all interactives — never `outline: none` without replacement.
- Meaningful icons `aria-label`; decorative `aria-hidden`.
- `lang="en"` on `<html>`; theme picker announces the current theme.
- All interactives keyboard-navigable; respects `prefers-reduced-motion` (disable `rise-in`, instant state changes only).
- Touch targets ≥ 44px; color never the only signal (status pills pair tint + text).

---

### 7. Interaction flows (web)

1. **Sign in:** welcome → `/login` → email/username + password → token pair (access in memory, refresh in an HttpOnly cookie) → `/`.
2. **Create post:** home prompt card → composer modal → media picker (1..N images \| 1 video) → [Post] → modal closes, feed insert with `rise-in`.
3. **Follow:** profile / search / list row → `FollowButton` flips optimistically to Following, then confirms via `follow(id)` / `unfollow(id)`; follower count derived (BR-2.3, never stored). Failure rolls back.
4. **Message:** `/messages` → open conversation → send → history cursor-paginated; unread badge via `last_read_message_id`.
5. **Moderate:** `/admin/reports` → review → action/dismiss → audit entry (append-only).
6. **Admin member action:** `/admin/members` → role/suspend/deactivate → audit entry; deactivated can't auth (FR-1.4).

---

### 8. Traceability matrix (web)

| Screen | FR | BR |
|--------|----|----|
| Welcome/Login | FR-1.1, FR-1.3 | BR-1.3, BR-1.5 |
| Home feed | FR-3.1, FR-3.2, FR-3.4, FR-3.7, FR-3.8, FR-5.1, FR-5.3 | BR-2.4, BR-3.1–BR-3.5 |
| Explore | FR-3.5 | BR-12 #2 |
| Watch | FR-5.3 | BR-2.2, BR-3.1, BR-5.1 |
| Notifications | FR-7.1, FR-7.2, FR-7.3 | BR-7.1–BR-7.3 |
| Profile | FR-2.1–FR-2.5 | BR-2.1–BR-2.4 |
| Messages | FR-6.1–FR-6.6 | BR-6.1–BR-6.6 |
| Compose | FR-3.1, FR-3.2, FR-5.1, FR-5.2 | BR-3.2, BR-3.3 |
| Admin | FR-1.4, FR-1.5, FR-9.x, FR-10.x | BR-1.4–BR-1.6, BR-9.x, BR-10.x, BR-11.3 |
| Settings | FR-1.7, FR-1.8, FR-7.3 | design.md §6 |

---

### 9. Implementation mapping (web → frontend/src)

| Spec section | Screen/component | Frontend file |
|--------------|------------------|---------------|
| Global shell | AppShell | `src/components/AppShell.tsx` |
| Global shell | LeftRail | `src/components/LeftRail.tsx` (bottom user chip opens AccountMenu) |
| Global shell | AccountMenu | `src/components/AccountMenu.tsx` (Settings + Sign out popup) |
| Global shell | RightRail | `src/components/RightRail.tsx` |
| Explore | Public photo feed with real images | `src/routes/explore.tsx` |
| Profile | Cover + About/Skills panels | `src/routes/profile.$username.tsx` |
| Notifications | Tabs + items | `src/routes/notifications.tsx` |
| Messages | Two-pane list + thread | `src/routes/messages.tsx` |
| Welcome | Welcome page | `src/routes/welcome.tsx` |
| Login | Login page | `src/routes/login.tsx` |
| Home feed | Home page | `src/routes/index.tsx` |
| Post card | Post card | `src/components/PostCard.tsx` |
| Composer | Composer | `src/components/Composer.tsx` |
| Interaction notes | BusyOverlay (regional loading overlay) | `src/components/BusyOverlay.tsx` |
| Interaction notes | useBusy (busy state + re-entry guard) | `src/hooks/useBusy.ts` |
| Explore | Explore page | `src/routes/explore.tsx` |
| Watch | Watch theater + routes | `src/routes/watch.tsx`, `src/routes/watch.$postId.tsx`, `src/components/watch/` |
| Notifications | Notifications page | `src/routes/notifications.tsx` |
| Profile | Profile page | `src/routes/profile.\$username.tsx` |
| Messages list | Messages list | `src/routes/messages.tsx` |
| Messages thread redirect | Legacy `/messages/:conversationId` → `/messages` | `src/routes/messages.\$conversationId.tsx` |
| Admin | Admin pages | *(not yet implemented — placeholder routes)* |
| Member settings | Settings dialog (account menu) | `src/components/SettingsPanel.tsx` |
| Component library | Avatar | `src/components/Avatar.tsx` |
| Component library | Theme picker | `src/components/ThemePicker.tsx` |
| Component library | Utilities | `src/lib/utils.ts` |
| Design tokens | Token definitions | `src/styles.css` |
| — | Route tree (generated) | `src/routeTree.gen.ts` |
| — | Root shell | `src/routes/__root.tsx` |
| — | Router | `src/router.tsx` |

Tests: `src/components/Avatar.test.tsx`, `src/components/BusyOverlay.test.tsx`, `src/components/Composer.test.tsx`, `src/components/PostCard.test.tsx`, `src/hooks/useBusy.test.tsx`, `src/test/setupTests.ts`, `vitest.config.ts`

---

## Part II — Desktop / tablet web

### 10. Global shell (desktop / tablet)

Three-column layout: **left rail / content column / right rail**. Content column is
`.page-wrap` — `min(1080px, 100% - 2rem)`, centered.

```
┌─────────────────────────────────────────────────────────────────────────────┐
├──────────┬──────────────────────────────────────────────┬──────────────────┤
│ Left Rail│  Content column  .page-wrap                  │ Right Rail       │
│ (w-64)   │                                              │ (w-80, lg+)      │
│ Chafgram ▸│  ┌─────────────────────────────────────────┐ │ Who to follow    │
│ Explore  │  │ Composer: "What's on your mind?"        │ │ [See all →]      │
│ Messages │  │ [Photo] [Video] [Feeling] [Poll] [Post]│ │ ┌─────────┐      │
│ Notifications│ │                                         │ │ avatar · Mey │
│ Profile  │  ┌─────────────────────────────────────────┐ │ Sokka 12.5K f │[Follow]│
│ Search   │  │ Post card                               │ │ ┌─────────┐      │
│          │  │ avatar · Dara · 2h ago · ···            │ │ avatar · Dara  │[Follow]│
│          │  │  body text                              │ │ Chan 8.7K f │[Follow]│
│          │  │  [media image]                          │ │ ┌─────────┐      │
│          │  │  ♥ 248              💬 32   ➤ 12   [bookmark]   │ │ avatar · Vizea│[Follow]│
│          │  │  [Like] [Comment] [Share] [Save]        │ │ 6.3K f    │[Follow]│
│          │  └─────────────────────────────────────────┘ │           Trending│
│          │  ┌─────────────────────────────────────────┐ │ 1 Tech & AI …   │
│          │  │ Post card …                             │ │ 2 Life in Cam… │
│          │  └─────────────────────────────────────────┘ │ 3 Developer Tips│
│          └─────────────────────────────────────────────┘ │ 4 Study and Career│
│ "Connect. Share. Belong."                                │ [Join Chafgram]  │
└──────────┴──────────────────────────────────────────────┴──────────────────┘
```

**Left rail** (`LeftRail` component): fixed `top-0 bottom-0 left-0`, `border-r`, `bg-[var(--surface)] backdrop-blur-md`, `w-64` expanded or `w-16` collapsed. The top row holds the brand chip + "Chafgram" wordmark (`Link to="/"` labelled "Chafgram home") and the panel-left collapse button right-aligned with `ml-auto`; when collapsed the whole brand link is hidden and only the expand icon remains. Nav links: Home · Search (`/search`) · Explore · Watch (`/watch`) · Messages · Notifications · Profile, with no unread badges in the rail. Active link: `bg-[var(--brand-light)] text-[var(--brand-dark)] font-semibold`. Inactive: `text-[var(--sea-ink-soft)] hover:bg-[var(--brand-light)]/50`. Bottom: the `AccountMenu` avatar trigger (Settings / Sign out) using `me`. Collapsed controls keep `aria-label`s. `AppShell` offsets content by `pl-64` / collapsed `pl-16` at every breakpoint with `pt-6` spacing. The choice persists in `localStorage['rail-collapsed']`.

**Right rail** (`RightRail` component): `w-80`, hidden below `lg` breakpoint. "Who to follow" (kicker + member list + "See all →"), "Trending" (numbered list + external arrows), "Join Chafgram Today" card (kicker + line + blue "Sign Up" pill). **Note:** signup is open; the boundary is who can reach the instance (BR-1.5).

**Responsive:** Desktop ≥ 1024px: three columns. Tablet 641–1023px: left rail collapses to icons or hides behind menu; right rail hidden; content full width. Mobile ≤ 640px: see Part III of this document.

---

### 11. Unauthenticated screens — desktop / tablet

### 4.1 Welcome (`/welcome`)

A public marketing page of full-bleed colour chapters, built from the 60-30-10 palette
(`design.md` §5). It always uses the light anchors - like the login artwork it is a brand
surface, not a themed app screen. No app shell, no global header.

**Chapters, in order:**

| Chapter | Field | Content |
|---------|-------|---------|
| 1. Statement | Slate White | Plain nav (wordmark, Home · Explore · About, Sign In link, Get Started button); two-line `h1` in Fraunces, line one in a pale ink and line two in full ink; supporting column bottom-right with the subtitle, [Get Started] and a "Learn More ↓" anchor to the product chapter |
| 2. Privacy | Deep Charcoal | `h2` in the dominant ink, then the self-hosted paragraph and the open-source / self-hosted / no-telemetry / your-storage line in the right columns |
| 3. Product | Slate White | `h2`, intro, and a vertical `Tabs` (Feed / Stories / Watch / Messages): each trigger is a label + one-sentence description, the panel is a `data-ui` interface fragment of that surface (post card, story frame, vertical video, conversation) |
| 4. Close | Royal Blue | `h2` "Your company feed starts here.", one paragraph, white [Get Started] button and a white Sign In link |
| Footer | Slate White | Board of tiles: statement tile, link tile, accent tile linking to `/register`, then a full-width charcoal tile with the wordmark at display size |

**Motion:** hero lines rise in on load (staggered); sections use a scroll-driven
`view()` rise where supported; stage switches cross-fade. All of it is CSS-only and
disabled under `prefers-reduced-motion`.

**Flow:** [Get Started] → `/register` (open signup, BR-1.5) → auto sign-in → `/onboarding`.
[Sign In] → `/login`.

Traceability: FR-1.1, FR-1.3, BR-1.3, BR-1.5.

### 4.2 Login (`/login`)

Full-bleed ambient background, centered island-shell card max ~480px. No rails/nav.

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Brand chip + wordmark | Top of card | Same as welcome |
| Kicker "Sign in to your workspace" | Below brand | `island-kicker` |
| h1 "Welcome back" | Below kicker | `display-title`, `text-3xl font-bold text-[var(--sea-ink)] leading-[1.02] sm:text-4xl`, `mb-2` |
| Email/username input | Below heading | `.demo-input`: `w-full border border-[var(--line)] rounded-full bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] text-sm text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] outline-none transition focus:border-[color-mix(in_oklab,var(--brand)58%,var(--line))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--brand)24%,transparent)]` |
| Password input | Below email | Same `.demo-input`, `type="password"` |
| [Continue] | Below inputs | `w-full rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--brand)22%,var(--surface-strong))] px-6 py-3 text-sm font-semibold text-[var(--sea-ink)] transition disabled:opacity-55 disabled:transform-none hover:!bg-[color-mix(in_oklab,var(--brand)30%,var(--surface-strong))]`; disabled until email + password filled |
| "Don't have an account?" + [Create account] | Below inputs | `mb-3 text-sm text-[var(--sea-ink-soft)]` + `font-semibold` link to `/register` |
| [← Back to welcome] | Link | `text-sm font-semibold text-[var(--brand-dark)] no-underline transition hover:text-[var(--brand)]` → `/welcome` |
| `.demo-alert` | Error state | `rounded-lg border border-[rgba(196,71,71,0.3)] bg-[rgba(196,71,71,0.1)] p-3 text-sm text-[#9f3030]` (never shown by default) |

**Flow:** email/username + password → [Continue] → BFF `loginRequest` → access token in browser memory + HttpOnly `chafgram_refresh` cookie → redirect `/`. A 401 on refresh clears the token and redirects back to `/login`. Errors: `.demo-alert` tinted red, never a bare code — always a path forward.

Traceability: FR-1.3, BR-1.3, BR-1.5, architecture.md §4.1.

---

### 12. Authenticated screens — desktop / tablet

**Interaction notes — loading patterns.** Use one pattern per item as listed in Part I §4:
content queries use skeleton screens; like/unlike and comment submission use optimistic UI;
login, post creation, and message sending use a loading overlay; Mark all notifications read
uses a spinner; media upload uses a progress bar. Use the XHR-reported percentage only when
the total is computable; otherwise use an indeterminate bar with no numeric value. The bar
measures browser-to-BFF transfer and stays visible until the BFF confirms acceptance. The
post-creation overlay starts after file transfer completes. The conversation `markRead` effect
is automatic and gets no loading pattern. Do not combine a
spinner or overlay with optimistic UI for the same action.

For an overlay, wrap its control region in a `relative` root with `aria-busy={busy}`.
The content subtree is `inert` while busy, and a `BusyOverlay` child (Part I §5) renders an
`aria-hidden`, `absolute inset-0` token surface with a spinner and an action-specific label
(e.g. `Signing in…`, `Posting…`, `Saving…`, `Sending…`, `Updating…`). A permanently mounted
`sr-only` sibling of the busy root carries `role="status" aria-live="polite"` with that label
while busy and empty text otherwise, so the announcement is not owned by `aria-busy`. The
visual overlay sits outside the inert subtree. Controls are also `disabled`, and `useBusy`
skips re-entry, so a rapid double click fires one mutation. Initial data loading (feed, comment thread) keeps `sand`/`foam` skeletons and
never shows an overlay; effect-driven `markRead` is excluded too. See [`design.md`](design.md)
§9–§10.

### 5.1 Home feed (`/`) — default landing

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Composer | Top of content column | `.island-shell rise-in rounded-xl overflow-hidden border border-[var(--line)] bg-white shadow-sm`; avatar row + textarea, attachment previews, action row |
| Composer avatar | Left of composer | `Avatar` size 32 |
| "What's on your mind?" | Composer header | `text-[0.875rem] font-medium text-[var(--sea-ink)] leading-none` |
| Textarea | Below header | `w-full mt-2 text-base text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] no-underline focus:ring-0 resize-none`, `rows={3}` |
| Chips [Photo][Video][Feeling][Poll] | Action row below textarea | `flex flex-wrap items-center gap-1 sm:gap-2`; icon + label. [Photo] opens a hidden `input[type=file][accept="image/*"][multiple]`, [Video] opens `accept="video/*"`; selected files upload sequentially as multipart XHR to the same-origin `POST /api/media/upload` BFF route. `UploadProgress` shows browser-reported transfer progress, then the returned `mediaIds` and post type go to `createPost`. The loading overlay appears only during post creation. Selected files show removable thumbnails before posting; upload failures appear in a `role="alert"` line and retain the draft and files. [Feeling] and [Poll] are disabled until implemented |
| [Post] button | Right of composer | `rounded-full border px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[var(--brand)]/30`; active `bg-[var(--brand)] hover:bg-[var(--brand-dark)]`; disabled `bg-[color-mix(in_oklab,var(--brand)20%,white_80%)] border-transparent text-[var(--brand-dark)]` disabled:opacity-60 |
| Post cards | Below composer, `mt-8 space-y-6` | See the Post card table below |
| "End of feed" | Bottom | `h-24 flex items-center justify-center text-[var(--sea-ink-soft)] text-sm` |

**Feed contents:** the home feed shows only **public** posts from members the viewer follows. Private posts and the viewer's own posts are excluded (private posts stay visible to their author under `/profile/me`, in search/watch/saved and by direct link). After a successful publish the composer modal closes and the feed stays mounted — no success message or redirect.

### 5.1.1 Post card (`.island-shell`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Shell | Card root | `.island-shell rounded-[1.5rem] overflow-hidden border border-[var(--line)] bg-white shadow-sm` |
| Header row | Top of card | `flex gap-3 p-4 sm:p-5`; avatar left, more-menu right (`ml-auto p-1.5 text-[var(--sea-ink-soft)] transition hover:text-[var(--sea-ink)]`) |
| Avatar + name + time | Header left | `Link to="/profile/$username" params={{username}}` wrapping `Avatar` size 32 + `flex flex-col leading-none`: name `text-sm font-semibold text-[var(--sea-ink)] block`, meta `text-[0.75rem] text-[var(--sea-ink-soft)] block` (`{createdAt} · {public|private}`, `edited` marker if applicable) |
| More menu | Header right | 3-dot circle SVG (`h-4 w-4`) |
| Body | Below header (if present) | `px-4 sm:px-5 pt-1 sm:pt-0 pb-3`: `m-0 text-base text-[var(--sea-ink)] leading-7` |
| Media | Below body (if present) | `px-4 sm:px-5 pb-5 sm:pb-0`: `aspect-video rounded-xl overflow-hidden border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)70%,white_30%)]` + `img h-full w-full object-cover` for photos; `video h-full w-full object-cover controls preload="metadata" playsInline` for VIDEO posts. Both use the 1-hour signed URL from GraphQL `Post.mediaUrls[index]` (`/api/media/:id?exp=…&uid=…&sig=…`, BFF proxy of the backend bytes endpoint with byte-range support). On `onError`, one BFF re-sign swaps `src`; posts without an attachment keep the SVG gradient placeholder. A single photo keeps the full-width frame; 2+ photos render in a `grid grid-cols-2 gap-1` of `aspect-square` tiles with **no cap**. Every photo is wrapped in a button labelled `Preview <alt>`: clicking opens `ImageLightbox` at that image |
| Interaction bar | Below media/body | `px-4 sm:px-5 pt-4 pb-5 sm:pt-0 border-t border-[var(--line)]`: `flex items-baseline justify-between gap-4 sm:gap-6 mb-3` with `♥ {count}` `text-sm font-semibold text-[var(--sea-ink)]` on the left and `{comments} comments` + `{shares} shares` `text-[var(--sea-ink-soft)] text-sm` grouped on the right. Counts and the viewer's reaction state come from the normalized `Post` cache entity, so they update in every feed query after a like/unlike or comment — not just the query that happened to be active |
| Action row | Below interaction bar | `flex items-center gap-5 sm:gap-8 pt-2`: [Like]/[Unlike] (`reactToPost`/`unreactToPost`), [Comment] (toggles thread), [Share] `flex items-center gap-1.5 text-sm font-medium text-[var(--sea-ink-soft)] transition hover:text-[var(--brand-dark)]` with SVG icons; liked state uses `text-[var(--brand-dark)]`; [Save] `ml-auto p-1.5 text-[var(--sea-ink-soft)] transition hover:text-[var(--sea-ink)]` bookmark SVG |
| Comment thread | Below action row when [Comment] is active | `mt-4 border-t border-[var(--line)] pt-4`: comments loaded by the `PostComments` query (oldest-first, up to 50) and rendered as rows with avatar + name + relative time + body. Composer below the list: text `Input` + [Post] button (disabled while empty). Submitting appends the returned comment to the visible thread and to the `postComments` cache, and increments the post's `commentCount`, so the new comment is visible immediately without a manual refresh. Empty list → `No comments yet.` |

**States:** loading → `sand`/`foam` shimmer skeletons for feed content; the comment thread shows a `Loading comments…` label until `PostComments` resolves. Empty → empty-state pattern (kicker + one line + one action); error → `.demo-alert`. Tombstoned posts invisible everywhere (BR-3.1); edited posts show `edited` marker (FR-3.2). Optimistic reactions/comments are rolled back on failure (FR-3.8, FR-4.1).

Traceability: FR-3.1, FR-3.2, FR-3.4, FR-3.7, FR-3.8, FR-4.1, FR-4.3, FR-5.1, FR-5.3, BR-2.4, BR-3.1–BR-3.5.

### 5.2 Explore (`/explore`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Header "Explore" + search | Top | `flex items-center justify-between mb-6`: h1 `m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl`; search button `rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] px-2 py-1.5 text-[var(--sea-ink-soft)] transition hover:text-[var(--sea-ink)]` |
| Tab pills | Below header | `flex gap-2 overflow-x-auto pb-2 mb-6 no-scrollbar`: each `rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] px-4 py-1.5 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)] whitespace-nowrap`; tabs: For You / Following / Trending / Nearby |
| Content grid | Below tabs | `grid gap-4 sm:grid-cols-2 lg:grid-cols-3`; each cell `.island-shell feature-card rise-in overflow-hidden rounded-xl`, populated by the `exploreFeed` query (public PHOTO posts from followed and unfollowed members) |
| Feature card media | Top of cell | `img h-48 w-full object-cover` with the post's first signed `mediaUrls[0]` (no placeholder gradients, no overlay); `alt` is the author's display name. Cards show no description or like count |

The Suggested Topics panel was removed. Tabs remain static. Traceability: FR-3.5 (Explore public photo feed), BR-3.7, BR-3.8, BR-12 #2.

### 5.2.1 Watch — vertical shorts feed (`/watch`, `/watch/$postId`)

Full-viewport theater (FR-5.3): the screen renders **without** `AppShell`/rail — a fixed
`inset-0` `.watch-theater` root that is always dark in both themes (`.watch-theater` scopes
the dark token set locally, since dark tokens only apply at `:root`; design.md §14 #5).
Top-left: back `Button` (icon); `Esc` exits (history back, else `/`).

| Component | Where | How |
|-----------|-------|-----|
| Feed container | Full viewport | `h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth motion-reduce:scroll-auto` over `watchFeed(first, cursor)`; one `h-[100dvh] snap-start` slide per post; `fetchMore` when the active slide is within 3 of the end (no "load more"); slides within 2 of the active one use `preload="auto"`, farther ones `preload="none"` |
| Slide player | Centered | `h-full aspect-[9/16] max-w-full` (full-bleed on mobile), `bg-[var(--foam)]`; `video loop playsInline muted` (autoplay driven by the active effect) with the signed `mediaUrls[0]` (one BFF re-sign on error); only the active slide plays |
| Gestures | On the player | Tap → play/pause (center flash icon); double-tap (260 ms window) → `reactToPost(LIKE)` + heart burst (`.watch-heart-burst`, disabled under `prefers-reduced-motion`); long-press ≥ 500 ms → more menu |
| Navigation | Wheel / keys / touch | Wheel (non-passive listener on the theater root, 350 ms lock), `↑/↓/PageUp/PageDown/Home/End` on `document`, `Space` toggles play/pause; native snap handles touch swipes (`onScroll` derives the index); pull-to-refresh when dragged down at scroll top > 80 px |
| Action rail | Right side of player | `Avatar` (→ profile) + `FollowButton` (disabled + "account suspended" `Badge` when author `status != ACTIVE`); reaction button with count → 6-type picker (LIKE LOVE HAHA WOW SAD ANGRY, optimistic `reactToPost`/`unreactToPost` + normalized cache update); comments button with count → `Sheet` (bottom on mobile, right ≥ sm) with `PostComments` + optimistic `CreateComment`; share button (copies `/watch/{postId}`, toast); more `DropdownMenu` (Save/Unsave, Copy link, Report → `Dialog` with `fileReport`); mute toggle |
| Caption | Bottom-left | `@username` (→ profile), body via `WatchCaption` (hashtags → `/search?q=…`, mentions → `/profile/:username`), relative time; white text with shadow over a bottom gradient |
| Position | — | Last watched post id in `sessionStorage['chafgram:watch:lastPostId']`, restored on `/watch`; `/watch/$postId` fetches pages until the post appears, else shows "not available" + link to `/watch` |
| Live region | — | `sr-only role="status" aria-live="polite"`: "Video {n} of {m}, by {author}" on every change |

**States:** loading → skeleton slides; empty → `Empty` ("No shorts yet" + upload hint);
error → `Alert` + retry; end of feed → "You're all caught up". Only `watchFeed` rows
appear — the backend already restricts to ready videos with `duration_ms ≤ 60000`
(BR-5.1), non-tombstoned, visible to the viewer, and past mutual blocks (BR-2.2).
Traceability: FR-5.3, BR-2.2, BR-3.1, BR-5.1.

### 5.3 Notifications (`/notifications`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Header | Top | `flex items-center justify-between mb-6`: h1 `m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl`; unread count `m-0 mt-1 text-sm text-[var(--sea-ink-soft)]`; [Mark all as read] button `rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] px-3 py-1.5 text-xs font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)]` |
| Notification items | List, `space-y-3` | Each `.island-shell rise-in flex items-center gap-3 p-4 sm:p-5 rounded-xl` |
| Avatar | Item left | `Avatar` size 32 |
| Action text | Item center | `m-0 text-base text-[var(--sea-ink)] leading-6`: actor `font-semibold`, action, target in `text-[var(--sea-ink-soft)] font-normal` |
| Timestamp | Below action | `text-[0.75rem] text-[var(--sea-ink-soft)] block` |
| Unread dot | Item right | `ml-auto inline-block h-2 w-2 rounded-full bg-[var(--brand)] shadow-[0_0_0_2px_rgba(255,255,255,0.9)]` |
| Footer | Bottom | `mt-10 flex items-center justify-center text-[var(--sea-ink-soft)] text-sm`: "That's everything so far." |

Types per FR-7.1: new follower, like/reaction, comment on your post, reply to your comment, @mention, direct message. In-app only (BR-7.1). Per-type mute (FR-7.3).

Traceability: FR-7.1, FR-7.2, FR-7.3, BR-7.1–BR-7.3.

### 5.4 Profile (`/profile/:username`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Shell | Card root | `.island-shell rise-in rounded-2xl p-6 sm:p-8 mb-8` |
| Avatar | Header left | `Avatar` size 56 with the signed `Member.avatarUrl` as the image and the initials as fallback |
| Name + handle | Header center | h1 `m-0 text-3xl font-bold text-[var(--sea-ink)] sm:text-4xl leading-[1.02]`; handle `@username` `ml-1 text-sm font-medium text-[var(--sea-ink-soft)]` |
| Bio | Below name | `m-0 mt-2 max-w-md text-base text-[var(--sea-ink-soft)] leading-7` (≤ 160, FR-2.1) |
| Stats row | Below bio | `mt-5 flex items-center gap-4 sm:gap-6 text-sm`: Posts / Followers / Following, each `font-semibold text-[var(--sea-ink)]` number + `text-[var(--sea-ink-soft)]` label; Followers and Following are `Link`s to `/profile/$username/followers` and `/following` |
| [Follow / Following] | Header right, other members only | `FollowButton` with `userId`, `name`, `isFollowing`; optimistic label and follower count, rollback on failure |
| [Edit Profile] | Header right, own profile only (`/profile/me`) | `Button` (brand pill) that opens `EditProfileDialog`; previously a dead `asChild` span with no handler |
| Right rail: About | `AppShell rightRail`, `xl` and up | `Card` with conditional rows: location (`MapPin`), link as external `a target="_blank" rel="noopener noreferrer"` (`Link` icon), `Joined <Month Year>` from `createdAt` via `Intl.DateTimeFormat` (`Calendar` icon); empty values render no row |
| Right rail: Skills | `AppShell rightRail`, `xl` and up | `Card` with one `Badge variant="secondary"` per skill; hidden when the member has none |
| Edit Profile dialog | Modal on the profile page, own profile only | `Dialog`/`DialogContent` (`island-shell` on desktop, full-screen `h-[100dvh]` below `sm`): avatar with image preview + "Change photo" (`accept="image/*"`, uploaded on save via the media pipeline), Display name (required, ≤ 80), Bio (`Textarea` ≤ 160 with live counter), Location (≤ 100), Link (`http(s)://` validated inline), Skills (Enter/comma adds a chip, ✕ removes, ≤ 20, ≤ 30 chars, case-insensitive dedupe); Join Date read-only. Save → busy button → `updateProfile` → "Profile updated" toast → close → Apollo cache updated for `Member`/`Me`. Errors stay inline in the dialog |
| [Share] | Stats row | `rounded-full border border-[var(--line)] bg-transparent px-4 py-2 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)]` + share SVG |
| Tabs | Below shell | `flex gap-2 border-b border-[var(--line)] pb-4 overflow-x-auto no-scrollbar sm:overflow-visible sm:flex-nowrap`: Posts | Replies | Media | Likes; active `rounded-full border-b-2 border-[var(--lagoon)] px-4 py-1.5 text-sm font-semibold text-[var(--sea-ink)]`; inactive `border-transparent` |
| Posts list | Below the profile shell | Full-width single-column `space-y-6` list of `PostCard`s (same shape as the home feed), from `memberPosts(username, first: 20)` for the displayed member (`/profile/me` resolves to the signed-in username); skeleton while loading, "No posts yet." when empty, visible error message on failure |

**States:** Deactivated → "Deactivated member"; suspended → visible + suspended badge (BR-2.4). Blocked: mutual-effect hiding (BR-2.2).

Traceability: FR-2.1–FR-2.5, BR-2.1–BR-2.4.

### 5.5 Direct messages — list (`/messages`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Header | Top | `flex items-center gap-4 mb-6`: h1 `m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl`; [New message] button `ml-auto rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)]` |
| Shell | List root | `.island-shell rise-in rounded-2xl overflow-hidden border border-[var(--line)]` |
| Section header | Top of shell | `border-b border-[var(--line)] px-4 sm:px-6 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--sea-ink-soft)]` |
| Conversation items | List, `divide-y divide-[var(--line)]` | Each a `button` that selects the conversation in the right pane: `block w-full text-left px-4 sm:px-6 py-4 hover:bg-[color-mix(in_oklab,var(--surface-strong)60%,white_40%)] transition`, `aria-current` on the active one |
| Avatar | Item left | `Avatar` size 40 |
| Name + status | Item center | `flex items-baseline gap-2`: name `text-sm font-semibold text-[var(--sea-ink)] block`; muted badge `inline-flex items-center gap-1 rounded-full border border-[rgba(47,106,74,0.18)] bg-[color-mix(in_oklab,var(--palm)10%,var(--chip-bg))] px-2 py-0.5 text-[0.65rem] font-bold text-[var(--palm)]` with dot `h-1.5 w-1.5 rounded-full bg-[var(--palm)]`; unread badge `ml-auto inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[var(--brand)] px-1 text-[0.625rem] font-bold text-white shadow-sm` |
| Preview | Below name | `m-0 text-[var(--sea-ink-soft)] text-sm truncate` |
| Time | Item right | `text-[0.7rem] text-[var(--sea-ink-soft)] whitespace-nowrap` |

**Rules:** At most one direct conversation per unordered pair (BR-6.1). Blocked members cannot message (BR-6.2). Unread via `last_read_message_id` (FR-6.4). Muted via `muted_until` (FR-6.5). No per-message read receipts (BR-6.6).

Traceability: FR-6.1, FR-6.4, FR-6.5, BR-6.1, BR-6.2.

### 5.6 Direct messages — thread (legacy `/messages/:conversationId`, redirects to `/messages`)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Header | Top | `mb-6 flex items-center gap-3`: [Back] link `text-[var(--sea-ink-soft)] no-underline transition hover:text-[var(--sea-ink)]` + back-arrow SVG; avatar size 32; name `text-sm font-semibold text-[var(--sea-ink)]`; right: "Delivered" `hidden sm:inline-block text-[0.75rem] text-[var(--sea-ink-soft)]` + more-options button `p-1.5 text-[var(--sea-ink-soft)] transition hover:text-[var(--sea-ink)]` |
| Shell | Message area | `.island-shell rise-in rounded-2xl h-[60vh] flex flex-col overflow-hidden border border-[var(--line)]` |
| Message area | Scrollable | `flex-1 overflow-y-auto p-4 sm:p-6`; `space-y-4` messages |
| Message bubble | Each message | `flex justify-end` (mine) / `justify-start` (theirs); bubble `max-w-[80%] rounded-2xl p-3`; mine `bg-[color-mix(in_oklab,var(--brand)22%,var(--surface-strong))] text-[var(--sea-ink)]`; theirs `bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] border border-[var(--line)] text-[var(--sea-ink)]`; sender name `m-0 mb-1 text-xs font-semibold text-[var(--sea-ink-soft)] uppercase tracking-wider` (theirs only); text `m-0 text-sm leading-6 whitespace-pre-wrap`; meta `m-0 mt-1 text-[0.65rem] text-[var(--sea-ink-soft)] text-right` time + `edited` |
| Composer | Bottom | `border-t border-[var(--line)] p-4 sm:p-6 bg-[color-mix(in_oklab,var(--surface-strong)90%,white_10%)]`: `relative` wrapper; input `w-full pl-10 pr-4 py-2 rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] text-sm text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] outline-none transition focus:border-[color-mix(in_oklab,var(--brand)58%,var(--line))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--brand)24%,transparent)]`; attach button `absolute left-2 top-1/2 -translate-y-1/2 p-1 text-[var(--sea-ink-soft)]`; send button `absolute right-2 top-1/2 -translate-y-1/2 rounded-full border border-[var(--line)] bg-[var(--brand)] p-1.5 text-[var(--brand-dark)] font-bold transition hover:bg-[var(--brand-dark)] hover:text-white shadow-sm` |

**Rules:** Cursor pagination `(conversation_id, id)` (FR-6.3). Sender name + `edited_at` (BR-6.4). Media via `message_media` (FR-6.6). Groups: create/title/add/remove, group admin role (FR-6.2).

Traceability: FR-6.2, FR-6.3, FR-6.4, FR-6.6, BR-6.3–BR-6.6.

### Search people (`/search`)

| Component | Where | How |
|-----------|-------|-----|
| Search input | Sticky below page title (`sticky top-0`, token surface) | `type="search"` labelled "Search people", placeholder "Search people by name or username…", 250ms debounce into the query term; `Esc` clears the filter |
| Member directory | On mount, before any typing | Single-column `<ul>` of `.island-shell` rows; each row has a profile `Link` with `Avatar` size 40, display name, `@username` and optional bio, plus a sibling `FollowButton` driven by `isFollowing`. Typing filters the same directory in place; clearing restores it |
| Status rows | Directory | Deactivated members render as a plain (non-link) row reading "Deactivated member" with no follow control; suspended members keep their identity with a "Suspended" badge and a disabled `FollowButton` (BR-2.4) |
| Load more | Below the list | Shown while `nextCursor` is non-null; `fetchMore` appends the next cursor page, merging unique members by `id` |
| Empty / error | Query states | Empty workspace: "You're the only member of this workspace yet."; filtered to nothing: "No people found."; failures: `role="alert"` with a path forward; loading: `island-shell h-16 animate-pulse` skeletons |
| Data source | GraphQL | `memberDirectory(query: String, first: Int = 20, cursor: String): MemberDirectoryPage!` ordered by username; empty `query` lists the whole directory, a prefix narrows the same list; self and both-way blocked members are excluded, deactivated/suspended members are included with their `status` |

### Followers and Following (`/profile/$username/followers`, `/profile/$username/following`)

| Component | Where | How |
|-----------|-------|-----|
| Member rows | Below heading | `space-y-3` list of `.island-shell` rows: profile `Link` with `Avatar` size 40, display name, `@username`, plus a sibling `FollowButton` |
| Empty / error | Query states | "No followers yet." / "No following yet." or a `role="alert"` message with a path forward |
| Data source | GraphQL | `followers(username: String!, first: 50)` / `following(username: String!, first: 50)`; `me` params resolve via `MeDocument` before querying |

Traceability: FR-2.2, BR-2.1–BR-2.4.

Traceability: FR-2.2, BR-2.2.

### 5.8 Admin console

Access: staff-only routes enforce `ROLE_ADMIN` (architecture.md §10). Auth failures return HTTP 200 + `errors[]` with `extensions.classification` — assert on `$.errors`, not status.

| Sub-screen | Path | Components |
|------------|------|------------|
| Members | `/admin/members` | `.demo-table-shell` overflow-x table; header `chip-bg`; row hover `lagoon` 8%; columns: avatar, username, display name, role, status, last action; role change buttons; suspend/deactivate/reactivate |
| Workspace settings | `/admin/settings` | Workspace name, slug, logo, primary color; note slug/name changes never rewrite content (BR-1.6); signup is open but bounded by instance reachability (BR-1.5) |
| Audit log | `/admin/audit` | Filter: actor, action, target type, date range; append-only entries; admin-visible only (BR-9.1) |
| Reports queue | `/admin/reports` | List reports (reason: spam\|harassment\|nsfw\|violence\|impersonation\|other); take ownership (`reviewing`), action (`actioned`) or dismiss (`dismissed`); rate limit 1 per member per target per 24h (BR-9.3, proposal) |

Traceability: FR-1.4, FR-1.5, FR-9.1–FR-9.6, FR-10.1–FR-10.5, BR-1.4–BR-1.6, BR-2.4, BR-9.1–BR-9.5, BR-10.1–BR-10.5, BR-11.3.

### 5.9 Member settings (dialog)

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Appearance section | Inside the settings dialog | Theme row (`Theme` + current theme) with a `Change` button opening `ThemePicker`: a dialog with a vertical toggle list of Auto, Light, Dark and the four dark variants, each with a swatch and a check on the active item |
| Notifications section | `.island-shell ...` | kicker "Notifications"; checkbox list `flex items-center justify-between px-4 py-3 cursor-pointer group`: label (title + helper `text-[0.75rem] text-[var(--sea-ink-soft)]`) + checkbox `rounded border-[var(--line)] text-[var(--brand)] focus:ring-[var(--brand)]` |

Traceability: FR-1.7, FR-7.3, design.md §6.

---

## Part III — Mobile web

The shared foundations in Part I apply to mobile web too; this track states only the
differences in shell, navigation and screen assembly. A native app is not the same thing —
see [`mobile-app-ui.md`](mobile-app-ui.md).

### 13. Global shell (mobile web)

Mobile web uses the **same collapsible left rail** as desktop — there is no mobile header and no bottom tab bar. The rail carries the brand row, collapse toggle and Search item; when collapsed it becomes a `w-16` icon strip. Content fills the remaining width with `pl-64` / collapsed `pl-16` and `pt-6`. Touch targets stay ≥ 44px and safe-area insets are respected. Screen content is single-column with the same components as Part II, condensed.

### 14. Unauthenticated screens — mobile web

### 4.1 Welcome (`/welcome`)

Single column, full viewport height, safe-area insets. Centered. Matches reference frame 1.

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Brand chip + wordmark | Top center | inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow; dot `h-2 w-2 rounded-full bg-[linear-gradient(90deg,#56c6be,#7ed3bf)]`; wordmark `font-bold tracking-tight` |
| Kicker "Private social for your company" | Below brand | `island-kicker` |
| h1 "Connect. Share. Belong." | Below kicker | `display-title` (Fraunces), `text-4xl font-bold text-[var(--sea-ink)] leading-[1.02] sm:text-6xl` |
| Lead paragraph | Below h1 | `max-w-lg text-base leading-8 text-[var(--sea-ink-soft)] sm:text-lg`, `m-0` |
| Illustration | Below lead | `relative h-64 sm:h-80 rounded-xl overflow-hidden border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)80%,white_20%)]` with radial-gradient overlay + centered speech-bubble glyph |
| [Sign in] | Primary CTA | `flex-1 rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--brand)22%,var(--surface-strong))] px-6 py-3 text-sm font-semibold text-[var(--sea-ink)] transition hover:bg-[color-mix(in_oklab,var(--brand)30%,var(--surface-strong))] sm:flex-none sm:w-48` → `/login` |
| [Create account] | Secondary | `flex-1 rounded-full border border-[var(--line)] bg-transparent px-6 py-3 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)] sm:flex-none sm:w-48` → `/register` |
| Footer note | Bottom | `text-[0.75rem] text-[var(--sea-ink-soft)]`: "New to Chafgram? Create an account." with a link to `/register`. |

**Flow:** [Sign in] → `/login`. [Create account] → `/register` (open signup, BR-1.5) → auto sign-in → `/onboarding`.

Traceability: FR-1.1, FR-1.3, BR-1.3, BR-1.5.

### 4.2 Login (`/login`)

Single column, full viewport height, safe-area insets. The collapsible rail is hidden on unauthenticated screens; there is no global footer.

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Header | Top | `[Back ←]` left, `[Theme ⓘ]` right; minimal |
| Kicker "Sign in" | Card top | `island-kicker` |
| h1 "Welcome back" | Below kicker | `display-title` (Fraunces) |
| Email/username input | Below heading | `.demo-input`: `w-full border border-[var(--line)] rounded-full bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)] text-sm text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] outline-none transition focus:border-[color-mix(in_oklab,var(--brand)58%,var(--line))] focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--brand)24%,transparent)]` |
| Password input | Below email | Same `.demo-input`, `type="password"` |
| [Continue] | Below inputs | `w-full rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--brand)22%,var(--surface-strong))] px-6 py-3 text-sm font-semibold text-[var(--sea-ink)] transition disabled:opacity-55 disabled:transform-none hover:!bg-[color-mix(in_oklab,var(--brand)30%,var(--surface-strong))]` |
| "Don't have an account?" + [Create account] | Below inputs | `mb-3 text-sm text-[var(--sea-ink-soft)]` + `font-semibold` link to `/register` |
| [← Back to welcome] | Link | `text-sm font-semibold text-[var(--brand-dark)] no-underline transition hover:text-[var(--brand)]` → `/welcome` |
| `.demo-alert` | Error state | tinted red, never a bare code — always a path forward |
| [Need help?] | Footer area | link |

**Flow:** email/username + password → [Continue] → BFF `loginRequest` → access token in browser memory + HttpOnly `chafgram_refresh` cookie → redirect `/`. A failed refresh clears the token and returns to `/login`.

Traceability: FR-1.3, BR-1.3, BR-1.5, architecture.md §4.1.

---

### 15. Authenticated screens — mobile web

### 5.1 Home feed (`/`) — default landing

Single column, `rise-in` entrance staggered ~90ms per post (`design.md` §9).

**Components (what/where/how):**
| Component | Where | How |
|-----------|-------|-----|
| Story row | Top, horizontal scroll | `flex gap-2 overflow-x-auto pb-2 mb-6 no-scrollbar`: [+] Create Story chip (outlined, `--line` border) + story avatars circular 56px with `--line` ring, status ring when unwatched |
| Composer | Below story row | `.island-shell`: avatar + "What's on your mind?" (Manrope lead) + chips [Photo][Video][Feeling][Poll] + primary [Post] button at right (rounded-full brand) |
| Post cards | Full-width, `.island-shell`, `--line` hairline separators | avatar 32px · name · `2h ago` · more `···`; body text (optional for media-only, FR-3.1; 5,000 char cap, BR-3.3); media (image or exactly 1 video, BR-3.2); placeholder tonal blue/sand gradient + glyph; reaction row `👍❤️ 248` · `💬 72` · share · bookmark; secondary actions [Like] [Comment] [Share] [Save] |
| Edited marker | Post body | `edited` shown (FR-3.2) |
| Tombstone | Post | Invisible everywhere (BR-3.1) |
| Deactivated/suspended | Profile | "Deactivated member" / suspended badge (BR-2.4) |

The feed shows only public posts from followed members; the viewer's own posts live on `/profile/me`. Publishing keeps the user on the feed with no success message. The composer includes a Public/Private selector (default Public); Explore shows public photo posts with real images and no Suggested Topics panel.

**States:** loading → `sand`/`foam` shimmer skeletons; empty → empty-state pattern; error → `.demo-alert`.

Traceability: FR-3.1, FR-3.2, FR-3.4, FR-3.7, FR-3.8, FR-5.1, FR-5.3, BR-2.4, BR-3.1–BR-3.5.

### 5.2 Explore (`/explore`)

Matches reference frame 3:

| Component | Where | How |
|-----------|-------|-----|
| Header "Explore" + search | Top | h1 + search icon |
| Tab pills | Below header | chip tokens: `For You` (active, brand fill) | `Following` | `Trending` | `Nearby` |
| Content grid | Below tabs | 2 columns on mobile; public PHOTO posts from every member with signed image URLs (FR-3.5 / BR-3.7 / BR-3.8) |
| Card | Each item | `.island-shell`, real post image only (no description or like count), hover lift |

The Suggested Topics panel was removed. Tabs remain static. Traceability: FR-3.5 (Explore public photo feed), BR-3.7, BR-3.8, BR-12 #2.

### 5.2.1 Watch — vertical shorts feed (`/watch`, `/watch/$postId`) — mobile

Same theater as desktop §5.2.1 (Part II), full-bleed: the player fills the viewport
(`aspect-[9/16] max-w-full` collapses to full width), safe-area insets respected, the
comments `Sheet` opens from the bottom at `h-[70dvh]`, and navigation is touch-swipe
(native snap) + pull-to-refresh at the top; wheel/keyboard apply on desktop web.
Traceability: FR-5.3, BR-5.1.

### 5.3 Notifications (`/notifications`)

List, newest first (FR-7.2), unread count + mark one/all read.

Each item: actor avatar · action text ("liked your post", "commented on your post", "replied to your comment", "mentioned you", "sent you a message", "started following you") · target preview · timestamp · read indicator (bold / unread dot).

Types per FR-7.1. In-app only (BR-7.1 — no email/push). Per-type mute preferences (FR-7.3).

Traceability: FR-7.1, FR-7.2, FR-7.3, BR-7.1–BR-7.3.

### 5.4 Profile (`/profile`)

Matches reference frame 4:

| Component | Where | How |
|-----------|-------|-----|
| Header avatar | Top | 56px · name "Rojame" · `@rojame` |
| Stats row | Below avatar | `128 Posts` · `2.4K Followers` · `320 Following` |
| [Edit Profile] | Stats row | Button (owner only) + share icon |
| Bio | Below stats | ≤ 160 (FR-2.1): "Software Engineer & Tech Enthusiast 🚀 · Always exploring new things." |
| Tabs | Below bio | `Posts` | `Replies` | `Media` | `Likes` (active underlined brand) |
| Body | Below tabs | Grid of own posts per tab |

Deactivated → "Deactivated member"; suspended → visible + suspended badge (BR-2.4). Blocked: mutual-effect hiding (BR-2.2); neither can follow/message (BR-2.1). Follow/unfollow (FR-2.2); block/unblock (FR-2.3); avatar upload via media pipeline (FR-2.4).

Traceability: FR-2.1–FR-2.5, BR-2.1–BR-2.4.

### 5.5 Direct messages — list (`/messages`)

Conversation list (full screen on mobile):

| Component | Where | How |
|-----------|-------|-----|
| Header | Top | "Messages" + search/new-conversation icon |
| List items | Full screen | Avatar/name · last-message preview · unread badge (`last_read_message_id`, FR-6.4) · muted indicator (`muted_until`, FR-6.5) |
| Tapping | Pushes | To conversation thread |

At most one direct conversation per unordered user pair (BR-6.1). Blocked members cannot message each other (BR-6.2).

Traceability: FR-6.1, FR-6.4, FR-6.5, BR-6.1, BR-6.2.

### 5.6 Direct messages — thread (legacy `/messages/:conversationId`, redirects to `/messages`)

| Component | Where | How |
|-----------|-------|-----|
| Header | Top | Conversation name + back |
| Message history | Main | Cursor pagination `(conversation_id, id)` (FR-6.3); sender name + `edited_at` (BR-6.4); media messages via `message_media` (FR-6.6) |
| Bottom composer | Fixed | Text input + attach image/video |

No per-message read receipts in v1 — conversation-level unread only (BR-6.6). Group conversations: create/title/add/remove, group admin role (FR-6.2); leave/removal (BR-6.3).

Traceability: FR-6.2, FR-6.3, FR-6.4, FR-6.6, BR-6.3–BR-6.6.

### 5.8 Admin surfaces (mobile-dense)

Access: staff-only routes enforce `ROLE_ADMIN`
(architecture.md §10). Auth failures return HTTP 200 + `errors[]` with
`extensions.classification` — assert on `$.errors`, not status.

On mobile, admin surfaces use the same single-column shell with denser lists (table patterns
from `design.md` §8, `.demo-table-shell`).

| Sub-screen | Components |
|------------|------------|
| Members | `/admin/members`: list/search/filter · avatar · username · role · status · last activity. Role change (only `admin` grants/revokes `admin`, BR-1.4). Suspend / deactivate / reactivate (FR-1.4, FR-1.5). |
| Workspace settings | `/admin/settings`: name, slug, logo, primary color (FR-1.1). Slug/name changes never rewrite member content (BR-1.6). Signup is open but never means internet-public (BR-1.5). |
| Audit log | `/admin/audit`: filter actor/action/target/date; append-only; admin-visible only (BR-9.1, BR-9.2, BR-11.3). |
| Reports queue | `/admin/reports`: list reports (reason: spam\|harassment\|nsfw\|violence\|impersonation\|other); take ownership (`reviewing`), action (`actioned`) or dismiss (`dismissed`); rate limit 1 per member per target per 24h (BR-9.3, proposal). |

Traceability: FR-1.4, FR-1.5, FR-9.1–FR-9.6, FR-10.1–FR-10.5, BR-1.4–BR-1.6, BR-2.4, BR-9.1–BR-9.5, BR-10.1–BR-10.5, BR-11.3.

### 5.9 Member settings (dialog)

| Component | Where | How |
|-----------|-------|-----|
| Theme picker | Top | Auto/Light/Dark/GitHub Dark/One Dark Pro/VS Code Dark+/Monokai, persisted `localStorage["theme"]`, cross-tab sync, `design.md` §6 |
| Notification preferences | Below theme | Per-type mute (FR-7.3) |
| Email verification / password reset | Below notifs | Via single-use tokens (FR-1.7, proposal) |

Traceability: FR-1.7, FR-7.3, design.md §6.

---

### 16. Component differences (mobile web)

| Component | What | Where | How (key classes/tokens) |
|-----------|------|-------|--------------------------|
| Brand chip | Circular brand mark + wordmark | LeftRail, Welcome, Login | `inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)]`; dot `h-2 w-2 rounded-full bg-[linear-gradient(90deg,#56c6be,#7ed3bf)]` |
| Search nav item | People search | LeftRail | Labelled "Search", links to `/search`, active state uses `--brand-light` |
| Tab pills | Segmented control | Explore | Chip tokens; active brand fill |
| Avatar | Circular profile image | Everywhere | `relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-[var(--line)] rounded-full bg-[color-mix(in_oklab,var(--surface-strong)88%,white_12%)]`; sizes 24/32/40/56 |
| Island shell | Card container | Every card | `.island-shell`: 1px `--line`, `165deg` `--surface-strong`→`--surface`, `--inset-glint`, two-layer shadow, `blur(4px)`, radius `0.9–1rem` |
| Composer | Post creation | Home, Compose | `.island-shell`; textarea + chips + brand Post button |
| Post card | Feed item | Home, Explore, Profile | `.island-shell`; header, body, media, interaction bar, action row |
| Pill / tag | Small label | Chips, tabs | `.demo-pill`: `inline-flex items-center gap-0.35 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-0.35 py-0.65 text-[0.75rem] font-weight-700 text-[var(--sea-ink-soft)]` |
| Button primary | Main action | Login, Composer | `rounded-full border border-[var(--line)] bg-[color-mix(in_oklab,var(--brand)22%,var(--surface-strong))] px-6 py-3 text-sm font-semibold text-[var(--sea-ink)]` |
| Button secondary | Ghost action | Login | `rounded-full border border-[var(--line)] bg-transparent px-6 py-3 text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-[var(--link-bg-hover)]` |
| Input | Text entry | Login | `.demo-input` per the Login screen in Parts II/III |
| Alert | Error/info message | Login | `.demo-alert`: `rounded-lg border ... bg-[rgba(...)] p-3 text-sm` tinted |
| Empty state | No content | Feed, Explore | kicker + one line + one action; never dead end |
| Badge | Unread/muted indicator | Tab bar, Messages, Notifications | `inline-flex h-5 w-5 items-center justify-center rounded-full ... text-[0.625rem] font-bold text-white shadow-sm` |

---

## Part IV — Responsive behavior

| Width | Track | Shell | Right rail | Notes |
|-------|-------|-------|------------|-------|
| Desktop ≥ 1024px | Part II | Three columns (collapsible left rail / content / right rail) | Visible | Full component set |
| Tablet 641–1023px | Part II, condensed | Left rail icon strip or hidden menu; content full width | Hidden | Tablet IA remains an open question (§17) |
| Mobile ≤ 640px | Part III | Same collapsible rail as desktop; single-column content, safe-area insets | Hidden | Touch targets ≥ 44px; see Part III |

Shared tokens, states, component semantics, accessibility and flows are in Part I; only
shell and screen assembly change between tracks. Per-screen differences are listed in
Part III. Tablet IA (icon rail or hidden menu) is still to be confirmed.

## Part V — Open questions and related links

### 17. Open questions (confirm with owner)

1. Final IA: left rail vs top tabs for Feed · Watch · Messages · Notifications — resolved for web (rail) per design.md §13 #1; still open for tablet.
2. Right rail ("Who to follow"/"Trending") ships in v1 or behind a flag — discover feed on/off default (BR-12 #2).
3. "Join Chafgram today" card copy now matches open signup (BR-1.5).
4. Brand mark for Chafgram (the rail's white "C" disc is a placeholder; design.md §14 #2).
5. ~~Watch: vertical shorts vs 16:9 inline player vs both (design.md §14 #1).~~ **Resolved 2026-12-05:** vertical shorts feed at `/watch` (full-viewport theater); long videos stay inline in the home feed (§5.2.1).
6. ~~Dark-mode watch view: pure `--bg-base` theater or lifted surface (design.md §14 #5).~~ **Resolved 2026-12-05:** the watch theater is always dark — `.watch-theater` scopes the dark token set locally (§5.2.1).

---

Related: [`mobile-app-ui.md`](mobile-app-ui.md) · [`design.md`](design.md) ·
[`product.md`](../product.md) · [`functional-requirements.md`](functional-requirements.md) ·
[`business-rules.md`](business-rules.md) · [`architecture.md`](architecture.md)
