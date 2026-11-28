# Responsive web + native app documentation design

Date: 2026-11-28
Status: implemented

## Intent

`docs/web-ui.md` must become the single spec for **web on every screen size**,
with desktop/tablet and mobile web clearly separated. `docs/mobile-ui.md` is not
a mobile-web spec in the new model — it is the spec for a **native mobile app**
(Flutter / React Native) and must be renamed `docs/mobile-app-ui.md` and rewritten.
`product.md` and `docs/architecture.md` currently rule native apps out, so their
scope statements must change with the docs.

## Decisions

- **`web-ui.md` structure:** shared foundation first (reference screens, design
  tokens, screen inventory, shared states, component library, accessibility,
  interaction flows, traceability, implementation mapping), then two screen
  tracks — **Part A: desktop / tablet web** and **Part B: mobile web** — each
  with its own global shell and per-screen what/where/how. One responsive
  behavior matrix states the breakpoints and which track applies. Mobile-web
  content currently in `mobile-ui.md` is folded into Part B, not left behind.
- **`mobile-app-ui.md`:** a genuinely new native-app spec — platform, navigation
  model, screen inventory, component conventions, states, accessibility, auth
  token storage, deep links, push notifications, media handling, offline behavior
  and release notes. No Tailwind classes or `frontend/src/` file mapping; native
  equivalents instead.
- **Native framework:** React Native (Expo) — decided by the owner. The spec is
  authoritative for RN/Expo; Flutter is not covered.
- **Scope changes:** `product.md` open question 8 is resolved to "responsive web
  plus optional native companions"; `docs/architecture.md` §1 topology adds a
  native client and §11 removes "mobile native apps" from the ruled-out v1 list.
  Native clients talk directly to the same GraphQL + REST API with a bearer
  token stored in platform secure storage — the browser BFF and its HttpOnly
  refresh cookie are browser-only.
- **Cross-references:** update `AGENTS.md`, `design.md`, `README.md`,
  `docs/web-ui.md`, and the renamed `docs/mobile-app-ui.md` so no link points at
  `mobile-ui.md`.

## Goals

- A reader can tell, for any screen, whether the rule is desktop, mobile web, or
  native app without reading two overlapping documents.
- No behavior is duplicated across the two web tracks except genuinely shared
  foundations.
- Every reference to the old filename is gone.
- Product and architecture docs no longer contradict the native-app spec.

## Settled during builder check

- **Product/architecture scope:** the human partner explicitly chose to allow
  native companions, so Q8 and architecture §11 are rewritten as decisions, not
  left open.
- **Push notifications:** future/proposal only. `BR-7.1` and architecture's
  "no push in v1" stay intact; the native spec labels push as not implemented.
- **Distribution:** per-company build with a configurable server URL (my call).
  No public single-store app; that would change the private self-hosted model.
- **Native session:** store a refresh token in platform secure storage and call
  the existing `/refresh` REST endpoint directly (my call). The doc flags that
  the endpoint is currently cookie-oriented and may need backend work later.
- **Tablet IA:** both web docs currently leave icon-rail vs hidden-menu vs
  bottom-tabs open. The responsive matrix keeps it as an open item rather than
  making a new product decision (my call).
- **Native admin screens:** listed as a proposal, not a shipped v1 scope (my call).
- **Offline:** read-only cached views with a stale-data banner (my call). No
  write queue or sync API is invented.
- **Traceability:** native-only capabilities (deep links, push, secure storage)
  are labelled as untraced proposals; no FR/BR ids are invented (my call).

## Non-goals / anti-goals

- No frontend code, native project, or backend changes — this is documentation
  only.
- No implementation schedule or staffing plan.
- Anti-goal: copying the current mobile-web Tailwind spec into the native doc.

## Constraints

- Keep the existing token palette and FR/BR traceability conventions.
- Preserve all current screens in both web tracks; the split is organizational,
  not a product change.
- Use relative Markdown links; keep docs-first with `design.md`.
- Docs-only change: no code tests, but `just verify` must stay green.

## Approaches considered

1. **One responsive web spec + one native spec (chosen)** — single source per
   platform, no duplication of shared foundations.
2. **Three separate web/native docs** — more isolation, duplicated tokens and
   components.
3. **Minimal relabel** — loses or mislabels the existing mobile-web detail.

## Left to the builder

- Exact heading numbers and table layout, provided the two web tracks are
  visibly separate and the responsive matrix is unambiguous.
- Exact native component names, provided they map cleanly to existing web
  components.
