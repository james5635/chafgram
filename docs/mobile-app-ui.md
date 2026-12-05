# Chafgram — Native App UI Specification

> UI specification for a **future native mobile app** (React Native + Expo, iOS and Android).
> This is a **proposal, not shipped software** — the responsive web app remains the v1 client.
> For web on any screen size see [`web-ui.md`](web-ui.md).
>
> The native app is opt-in per company: it connects only to that company's self-hosted
> instance, never to a public Chafgram service.

---

## 1. Scope and platform

- **Framework:** React Native with Expo (authoritative); TypeScript for shared types.
- **Platforms:** iOS and Android, phone first; tablets use the same layouts with wider gutters.
- **Distribution:** per-company build (own bundle id / signing keys) with a configurable
  server URL entered at first launch or injected by the admin. No single public store app
  that discovers arbitrary servers.
- **Status:** design proposal. No native project exists in the repository yet.

## 2. Instance discovery

- First launch asks for the workspace URL (HTTPS only) before sign-in.
- The app validates the instance via `GET /api/v1/workspace` (public branding endpoint),
  then stores the URL locally.
- A company can pre-seed the URL in a managed build. Changing it signs the user out and
  clears the local cache.

## 3. Navigation model

- **Stack navigation** for push/pop flows: Welcome → Login → app; Conversation → Thread;
  Profile → Edit; Settings → sub-pages.
- **Bottom tab bar** for the primary app: Home · Explore · **+** (compose) · Messages ·
  Profile. Active tab uses `--brand` icon + label; inactive uses `--sea-ink-soft`.
- Settings is reached from Profile, not from the tab bar.
- Admin surfaces are a proposal (§17), not part of v1 navigation.

## 4. Screen inventory

| Screen | Auth | Primary action |
|--------|------|----------------|
| Welcome | No | Sign in; contact admin |
| Login | No | Username/email + password |
| Home feed | Yes | Compose via FAB; scroll following feed |
| Post detail | Yes | Read post and comments; react/comment |
| Explore / Watch | Yes | Browse For You / Following / Trending / Nearby |
| Notifications | Yes | Read activity; mark all read |
| Profile | Yes | View own posts; edit profile |
| Messages list | Yes | Open a conversation |
| Message thread | Yes | Read/send messages |
| Compose | Yes | Text/photo/video post |
| Settings | Yes | Theme, notification preferences, sign out |
| Admin surfaces *(proposal)* | Admin | Members, reports, audit (scope open) |

## 5. Global shell

- Single column, safe-area insets (status bar and home indicator), no web rails.
- Header variants: brand + search (Home/Explore), title + back (pushed screens), title +
  action (Messages/Notifications).
- Bottom tab bar fixed, 5 destinations, ≥ 44pt touch targets, safe-area padding.
- No `window`/DOM concepts: sheets, alerts and action lists use native primitives.

## 6. Screen contracts

### 6.1 Welcome / Login
Brand mark, kicker, display title, lead copy, primary/secondary buttons. Login has
username/email and password fields, [Continue], an error alert, and a link back to
Welcome. Buttons show an inline busy indicator and are disabled while signing in.

### 6.2 Home feed
Composer entry FAB → Compose. Feed rows mirror the web `PostCard`: author, relative time,
body, media, reaction/comment counts, Like / Comment / Share / Save. Media opens a native
full-screen image viewer with previous/next; video uses the platform player.

### 6.3 Explore / Watch
Tab pills (For You · Following · Trending · Nearby) and a scrollable card list with cover
media, title and reaction count. Watch is the full-screen vertical shorts feed at `/watch`
(same theater as web, full-bleed; §17 #3 resolved 2026-12-05).

### 6.4 Notifications
In-app activity list with actor avatar, action text, timestamp, unread dot and [Mark all
as read]. No push in v1 (§12).

### 6.5 Profile
Cover image, overlapping avatar, display name, handle, bio, stats, [Edit Profile], tabs
(Posts · Replies · Media · Likes) and a single-column post list. `/profile/me` is resolved
to the signed-in username, as on web.

### 6.6 Messages
Two screens: conversation list (search, avatar, name, preview, time, unread badge) and
thread (message bubbles, edited marker, composer with attach + send). Pagination uses the
same cursor contract as web.

### 6.7 Compose
Text field plus Photo/Video pickers. 1..N images or exactly one video, no mixed posts.
Selected media shown as removable tiles; upload progress inline; one primary [Post].

### 6.8 Settings
Theme (system/light/dark), notification preferences, and Sign out.

## 7. Component conventions

Native equivalents of the web component library; no web utility classes or web file paths.

| Native component | Web counterpart | Notes |
|------------------|-----------------|-------|
| `AppCard` | Island shell | Tokens mapped to native theme values |
| `PrimaryButton` / `GhostButton` | Primary / secondary button | 44pt minimum height |
| `Avatar` | Avatar | Initial fallback with deterministic tint |
| `TextField` | Input | Platform keyboard, secure entry for password |
| `BusyIndicator` | Busy overlay | Inline spinner + disabled control; no DOM overlay |
| `TabBar` / `TabPill` | Rail links / tab pills | Bottom bar and horizontal pills |
| `Sheet` | Bottom sheet / dialog | Compose, share, and action lists |
| `Toast` | Success toast | Auto-dismiss, no interruption |

## 8. States

Loading: native skeletons/shimmers for content, never a blocking spinner. Action busy:
inline indicator + disabled control. Empty: kicker + one line + one action. Error: tinted
alert with a path forward, never a bare code. Success: brief toast.

## 9. Accessibility

VoiceOver/TalkBack labels on all icon-only controls; dynamic type support; ≥ 44pt touch
targets; color never the only signal; respect Reduce Motion; semantic headings and focus
order matching visual order.

## 10. Auth and token storage

- Access token held in memory; refresh token stored in Keychain (iOS) / Keystore (Android).
- GraphQL and REST calls go directly to the company instance with `Authorization: Bearer`.
- The browser's BFF and HttpOnly refresh cookie are **not** used by native. The existing
  `/api/v1/auth/refresh` endpoint is currently cookie-oriented, so a native session
  contract may require backend work before this spec can be implemented.
- Sign-out clears both tokens and all cached user data.

*(Native-only capability — no FR/BR id assigned yet.)*

## 11. Deep links *(proposal)*

Universal links / Android app links for `https://<instance>/profile/<username>`,
`/messages/<conversationId>` and media. A custom scheme is a fallback for per-company
builds. Opening an unauthenticated link launches Welcome/Login, then resumes the target.

*(Native-only capability — no FR/BR id assigned yet.)*

## 12. Push notifications *(future / proposal)*

Not implemented. `BR-7.1` still requires notifications to be in-app only and nothing sent
outside the company instance; APNs/FCM would route through vendor servers and need a
backend change. This section is a placeholder, not a shipped capability.

## 13. Offline behavior *(proposal)*

Read-only cached views (feed, profile, thread) with a persistent "Offline — showing cached
content" banner. No write queue, no conflict resolution, and no new sync API.

*(Native-only capability — no FR/BR id assigned yet.)*

## 14. Media handling

Uploads use the existing multipart REST endpoint with the bearer token. Playback uses
short-lived signed URLs; cache bytes only for the signed URL's lifetime and re-sign on
expiry. Camera and photo library respect platform permissions.

## 15. Release and operations

Per-company build with its own signing and bundle id; server URL configured at build or
first launch. Versioning follows the web release train; updates ship through the platform
store or managed distribution. No telemetry or analytics unless the company opts in.

## 16. Native-only capabilities without FR/BR ids

Deep links, push (future), offline cache, secure token storage, and platform permissions
have no functional-requirement or business-rule ids yet. They are proposals and must be
added to the FR/BR docs before implementation.

## 17. Open questions

1. Is a native app actually funded/scheduled, or does this remain a design proposal?
2. Per-company builds vs a managed store app with server discovery.
3. ~~Watch presentation: vertical shorts, 16:9 player, or both.~~ **Resolved 2026-12-05:** vertical shorts feed at `/watch`; long videos stay inline in the feed.
4. Admin screens in v1 or later.
5. Does `/api/v1/auth/refresh` need a native-friendly (non-cookie) contract?
6. Push provider and BR-7.1 amendment, if ever approved.

## 18. Related

[`web-ui.md`](web-ui.md) · [`design.md`](design.md) · [`product.md`](../product.md) ·
[`business-rules.md`](business-rules.md) · [`architecture.md`](architecture.md)
