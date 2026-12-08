# Chafgram — Functional Requirements

> What Chafgram must do (FR). Companion doc: [`business-rules.md`](business-rules.md), the
> rules it must obey (BR) — same section numbering, so `FR-3.4` and `BR-3.2` describe the
> same feature area. Scope: the full product — Facebook/Instagram-inspired private social
> platform, self-hosted per company.
> Data-model enforcement lives in `backend/api/src/main/resources/db` — the single source
> of truth for the schema (Flyway migrations in `db/migration/`); behavior without a
> schema anchor is stated as a rule in `business-rules.md`.
> Items marked **(proposal)** need owner sign-off.
> Priority: **M**ust / S**h**ould / **C**ould (MoSCoW).
>
> Roles: `member`, `admin` — one workspace per deployment.

## 1. Identity & workspace

**FR-1.1 (M)** An admin creates/configures the workspace: name, slug, logo and primary
color.
**FR-1.2 (M)** Self-serve registration is always open: any visitor creates an account with
a username, email and password, and is signed in immediately. The first account in a
fresh deployment becomes `admin`; later accounts are `member`.
**FR-1.3 (M)** Members authenticate with a username or email plus password. Login
issues a short-lived bearer access JWT and an opaque, rotating refresh token stored
as a hash and carried in an HttpOnly cookie; no HTTP sessions are used.
**FR-1.4 (M)** Admins can change member roles, suspend, and deactivate; deactivated
members cannot authenticate; suspended members can read but not write.
**FR-1.5 (S)** Admins can reactivate suspended/deactivated members.
**FR-1.6 (S)** *Removed in the token-auth cutover:* member-managed passkeys
(registration, naming, individual revocation); no WebAuthn endpoints or UI ship.
**FR-1.7 (S)** Optional email verification and password-reset flows via single-use,
time-boxed tokens (`account_tokens`, only SHA-256 hashes stored).
**FR-1.8 (M)** Each member has a UI language (`en` or `ja`, default `en`), stored on the
user and changeable in Settings. The choice applies immediately, sets `<html lang>`, and
persists across devices. API errors are localized by stable error codes.
**FR-1.9 (M)** The login screen shows one of the workspace's admin-managed artwork images
behind a floating, partially transparent sign-in card (falling back to the default surface
when none is configured). Only an admin can add or remove images, only their own ready image
can be added, and the public bytes route serves registered artwork only. *(proposal)*

## 2. Members, profiles & social graph

**FR-2.1 (M)** Members have profile: username, display name (≤ 80), bio (≤ 160), avatar,
location (≤ 100), link (`http`/`https` only, ≤ 2048), and up to 20 skills (≤ 30 chars each).
A member edits their own profile through `updateProfile` — an empty string/array clears the
field, an omitted argument leaves it unchanged, and skills are replaced atomically in one
transaction. The profile page About panel renders the live values (location, external link with
`rel="noopener noreferrer"`, skills, `Joined <Month Year>` from the account creation date).
**FR-2.2 (M)** Follow/unfollow any member; view followers/following lists; browse the paginated member directory on `/search` (empty query lists all members, a prefix filters the same list).
**FR-2.3 (M)** Block/unblock a member.
**FR-2.4 (S)** Avatar upload via the media pipeline (`avatar_media_id`). `Member` carries
`avatarUrl`: a viewer-bound signed URL (≥1h TTL, rounded to a 5-minute cache bucket) for the avatar bytes, so every surface
(profile, post cards, comments, notifications, member directory, follow lists, the account
chip) shows the real image with the initials as fallback.
**FR-2.5 (S)** Last-seen presence (throttled client updates).

## 3. Posts & feed

**FR-3.1 (M)** Members create posts: text notes, photo posts (1..N images), video posts
(1 video). Body optional for media-only posts. Each post has a visibility chosen at
creation: public (every workspace member) or private (author only), default public.
A post can be shared: its canonical link (`/post/{id}`) can be copied, or the post
forwarded into a direct message as a preview card that links back to it.
**FR-3.2 (M)** Posts can be edited; `updated_at` records the edit; `edited` marker shown.
**FR-3.3 (M)** Authors delete own posts; `admin` deletes any post; deletion is
a tombstone (`deleted_at`), not a row drop. The post menu offers Delete (author or
admin only) behind a confirmation, and the post leaves feeds and counts.
**FR-3.4 (M)** Home feed = reverse-chronological following-feed of **public** posts from
members you follow, with cursor pagination. The viewer's own posts and private posts are
not shown.
**FR-3.5 (M)** Explore = reverse-chronological grid of **public photo** posts from every
member (followed or not), with real signed images. The workspace-wide "discover" query
returns public posts plus the viewer's own private posts.
**FR-3.6 (S)** Full-text search over posts (`FULLTEXT(body)`), scoped to the workspace,
excluding tombstones, blocked authors and other members' private posts.
**FR-3.7 (S)** Save/unsave posts; saved list per member.
**FR-3.8 (S)** Reactions on posts and comments: `like|love|haha|wow|sad|angry`
(`post_reactions`, `comment_reactions`).
**FR-3.9 (C)** Drag-and-drop reordering of multi-image posts *(proposal)*.

## 4. Comments

**FR-4.1 (M)** Members comment on posts; replies to comments allowed at 1 level of depth.
Replies render indented under their parent with a reply-count toggle, and the parent
author is notified.
**FR-4.2 (M)** Comment authors edit own comments (`edited_at` shown); authors and
`admin` can delete (tombstone).
**FR-4.3 (M)** Comments list per post with cursor pagination, oldest-first.
**FR-4.4 (S)** @mentions in comments/post bodies notify mentioned members. *(proposal:
parse at write time; membership of mention scope = same workspace)*
**FR-4.5 (C)** Reactions on comments (see FR-3.8).

## 5. Media & video

**FR-5.1 (M)** Members upload images (JPEG/PNG/WebP, ≤ 20 MB) and videos
(MP4/WebM, ≤ 4 GB). *(proposal limits)*
**FR-5.2 (M)** Server processes uploads asynchronously: transcode (video), thumbnail,
dimensions, duration, blurhash → `media_assets.status: processing → ready|failed`.
**FR-5.3 (M)** Short videos: ≤ 60 s, surface in the vertical short-video feed ("watch",
`/watch`, deep-linkable per post). Longer videos surface only in the regular feed (inline
player); the Watch area is shorts-only (BR-5.1 predicate).
**FR-5.4 (M)** Media is referenced from posts (`post_media`) and messages (`message_media`).
**FR-5.5 (S)** Avatar/logo uploads reuse `media_assets` (owner = uploader; logo kind
image).
**FR-5.6 (S)** Failed uploads are retryable by the owner; stuck `processing` rows are
marked `failed` by a sweeper after 24 h. *(proposal)*
**FR-5.7 (C)** Direct media URLs are unguessable (opaque `storage_key`, time-limited
download if storage is S3-compatible).

## 6. Messaging

**FR-6.1 (M)** 1:1 direct messages with any member (unless blocked).
**FR-6.2 (S)** Group conversations: create, title, add/remove members, group admin role
(`conversation_members.role`).
**FR-6.3 (M)** Message history with cursor pagination `(conversation_id, id)`.
**FR-6.4 (M)** Unread badge per conversation via `last_read_message_id`; "mark read" on
open.
**FR-6.5 (S)** Mute a conversation until a given time (`muted_until`); muted = no badge.
**FR-6.6 (M)** Media messages (image/video) in both 1:1 and groups via `message_media`.
**FR-6.7 (S)** Real-time delivery. *(proposal — WebSocket/SSE; transport decision pending;
pre-MVP behavior = poll/refresh)*

## 7. Notifications

**FR-7.1 (M)** Notify members on: new follower, like/reaction, comment on your post,
reply to your comment, @mention, direct message.
**FR-7.2 (M)** Unread count + list, newest first; mark one/all read.
**FR-7.3 (S)** Per-type mute preferences — `notification_preferences` (presence = muted;
V1).

## 8. Search & discovery

**FR-8.1 (S)** Search posts by text (FULLTEXT), filter: notes/photos/videos.
**FR-8.2 (C)** Member search (username/display name prefix match). *(proposal)*
**FR-8.3 (C)** Trending/popular within workspace. *(proposal — feed ranking open)*

## 9. Moderation & reports

**FR-9.1 (M)** Members report a post, comment, message, or user
(`reason: spam|harassment|nsfw|violence|impersonation|other`).
**FR-9.2 (M)** Admin report queue: list reports, take ownership (`reviewing`),
action (`actioned`) or dismiss (`dismissed`).
**FR-9.3 (M)** Actions taken by admins write `audit_log` entries (append-only).
**FR-9.4 (M)** admins can delete any post/comment/message and can suspend
or deactivate any member and change roles.
**FR-9.5 (S)** View the audit log (who did what, when) — admin-visible.
**FR-9.6 (S)** Bulk actions (e.g., purge reported media). *(proposal)*

## 10. Workspace administration & ops

**FR-10.1 (M)** Admin console: members (list/search/filter/role/suspend/deactivate),
workspace settings (name/slug/logo/color).
**FR-10.2 (S)** Audit log viewer with filter (actor, action, target type, date range).
**FR-10.3 (S)** Backup/export: admin-triggered full export of workspace data.
*(proposal — format TBD; GDPR-style member export per member)*
**FR-10.4 (S)** Instance health: actuator endpoints for uptime/metrics (admin-only).
**FR-10.5 (C)** Scheduled retention jobs (e.g., purge `processing` media).
*(proposal)*


## 11. Stories

**FR-11.1 (M)** Members create ephemeral stories from uploaded images or videos (one
media item per story), visible for the workspace story lifetime (default 24 hours) and hidden from every live
query after `expires_at` (rows are retained for the future archive).
**FR-11.2 (M)** Story audience is `followers` (default) or `only_me`; blocked members in
either direction never see a story. The tray lists the viewer's own stories plus followed
members', unseen groups first.
**FR-11.3 (M)** Opening a story marks it viewed for that member (never the author);
the tray ring shows unseen vs viewed. The viewer auto-advances at the workspace pace
(default 5s for images; video on end),
pauses on long-press or Space, and supports tap zones, arrow keys, swipe and Escape.
**FR-11.4 (M)** Swiping up in the viewer opens a reply composer pre-filled with the author
handle; the DM references the live story (author + permalink) and never copies its media.
A story can also be forwarded into any conversation. After expiry the card reads as
expired. *(proposal)*
**FR-11.5 (M)** Members react to a story with one of six reaction types (like, love, haha,
wow, sad, angry); one reaction per viewer, changeable, and the author is notified once.
*(proposal)*
**FR-11.6 (M)** Members report a story from the viewer's more menu with the standard
reason and optional details; a member cannot report their own story. *(proposal)*
**FR-11.7 (M)** The author sees the viewer list (avatar, name, time, reaction) for their
own story, refreshed while open; nobody else can query it. *(proposal)*
**FR-11.8 (M)** `GET /story/:storyId` (web route) opens a single story through the same
audience, block and expiry rules as the tray; missing, expired and not-visible are
indistinguishable. *(proposal)*
**FR-11.9 (M)** Authors decorate a story with structured overlays: text, freehand drawing and
location/mention/hashtag stickers. The server validates a versioned JSON document (limits,
coordinates, colors, sticker fields); overlays render over images and videos, mentions link
to profiles and hashtags to search. *(proposal)*
**FR-11.10 (M)** Creation offers a camera capture input (native camera on mobile) or a single
gallery image/video, and "Save to device" exports the composed image as PNG (for video it
saves the source file). *(proposal)*
**FR-11.11 (M)** Story audience includes the author's persistent Close Friends list and a
per-story custom member list (both capped, managed from Settings → Privacy and the creation
dialog). Listed members can view a story even without following the author; blocks and
expiry always take precedence, and list membership is live (removal revokes access).
*(proposal)*
**FR-11.12 (M)** Admins configure the story expiry (default 24 hours, 1–168) and viewer
auto-advance (default 5 seconds, 2–15) for the workspace; members cannot. New stories use
the configured expiry at creation (existing stories keep theirs), and the viewer uses the
configured pace. *(proposal)*

**FR-11.13 (M)** Members keep their own stories as named highlights on their profile.
A highlight replays its stories sequentially in the viewer without expiry and is visible to
anyone who can see the profile (blocks still apply); only the owner can create, rename,
re-cover (a story frame or an uploaded image) or delete one. *(proposal)*

**FR-11.14 (M)** The author has a private archive of expired stories, browsable as a month
calendar in the viewer's timezone; a day opens its stories with read-only replay. No other
member (admin included) can read it. *(proposal)*
**FR-11.15 (M)** The archive shows author-only insights per story, day and month: views,
replies, shares and early exits (a viewer leaving before the sequence finishes, counted per
departure; DM story context distinguishes replies from shares). *(proposal)*

See also: [`product.md`](../product.md) (intent), [`business-rules.md`](business-rules.md)
(rules), [`architecture.md`](architecture.md) (how).
