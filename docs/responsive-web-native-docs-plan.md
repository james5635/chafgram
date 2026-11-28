# Responsive Web + Native App Documentation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `web-ui.md` the single responsive-web spec for desktop and mobile screens, and rename/rewrite `mobile-ui.md` as a React Native (Expo) native-app spec, with scope docs updated.

**Architecture:** Documentation-only restructure. Shared web foundations stay in one place; desktop/tablet and mobile web become visibly separate tracks inside `web-ui.md`. The native doc is a new RN/Expo contract, and product/architecture/design/AGENTS/README cross-references are updated so nothing points at the old filename or rules native apps out.

**Tech Stack:** Markdown docs only; no code changes.

**Spec:** `docs/responsive-web-and-native-docs-design.md`

The repo ignores `docs/superpowers/`, so this plan is tracked under `docs/`.

## Global Constraints

- `docs/web-ui.md` covers web on all screen sizes, split into a shared foundation and two tracks: **desktop/tablet web** and **mobile web**.
- `docs/mobile-ui.md` is renamed `docs/mobile-app-ui.md` and rewritten as a **React Native (Expo)** native-app spec — no Tailwind classes, no `frontend/src/` file mapping.
- Push notifications are documented as **future/proposal** only; `BR-7.1` and architecture's "no push in v1" remain unchanged.
- `product.md` question 8 resolves to responsive web + optional native companions; `docs/architecture.md` §11 removes the native-app exclusion and §1 topology adds a native client talking directly to GraphQL/REST with secure-storage tokens.
- Native-only capabilities are labelled untraced proposals; no FR/BR ids invented.
- No new dependencies; no code changes; `just verify` green.

## Review Focus

1. No stale `mobile-ui.md` references anywhere — checked with `grep -rn 'mobile-ui\.md' .` returning no hits.
2. Every screen in the old web spec still appears in `web-ui.md` — checked by grepping route paths `/welcome`, `/login`, `/`, `/explore`, `/notifications`, `/profile`, `/messages`, `/compose`, `/settings`, `/admin`.
3. Desktop and mobile web tracks are visibly separate with an unambiguous responsive matrix.
4. Native doc contains no web implementation details (no `frontend/src`, no Tailwind utility classes) and names RN/Expo as authoritative.
5. Product/architecture scope statements no longer contradict the native spec, and BR-7.1 is untouched.

---

### Task 1: Restructure `web-ui.md` as a responsive-web spec

**Files:**
- Modify: `docs/web-ui.md`

- [ ] **Step 1: Capture the current screen/route list**

Run: `grep -n '^###\\? ' docs/web-ui.md > /tmp/opencode/web-ui-before-headings.txt`
Expected: a list of all existing sections and screens is saved for comparison.

- [ ] **Step 2: Rewrite the document structure**

Rewrite `docs/web-ui.md` with these parts, preserving all existing content and moving (not deleting) it:
  - Part I Shared web foundations: reference update, design tokens, screen inventory, states, component library index, accessibility, interaction flows, traceability, implementation mapping.
  - Part II Desktop / tablet web: global shell (including the collapsible rail), unauthenticated screens, authenticated screens (home, post card, explore, notifications, profile, messages list/thread, compose, admin, settings).
  - Part III Mobile web: global shell (single column, bottom tabs/FAB, safe areas), unauthenticated and authenticated screens condensed from the existing `mobile-ui.md` content, with per-screen differences from desktop called out.
  - Part IV Responsive behavior: a breakpoint matrix (desktop ≥1024, tablet 641–1023, mobile ≤640) stating which track applies and which items are shared; tablet IA remains an open question.
  - Part V Open questions and related links.

- [ ] **Step 3: Verify no screen was lost**

Run: `for p in /welcome /login /explore /notifications /profile /messages /compose /settings /admin; do grep -q "$p" docs/web-ui.md || echo "MISSING $p"; done`
Expected: no `MISSING` lines. Also confirm both `Desktop` and `Mobile` headings exist.

- [ ] **Step 4: Commit**

```bash
git add docs/web-ui.md
git commit -m "docs: split web UI spec into desktop and mobile web tracks"
```

---

### Task 2: Rename and rewrite the native-app spec

**Files:**
- Rename: `docs/mobile-ui.md` → `docs/mobile-app-ui.md`
- Modify: `docs/mobile-app-ui.md`

- [ ] **Step 1: Rename the file**

Run: `git mv docs/mobile-ui.md docs/mobile-app-ui.md`
Expected: old path gone, new path tracked as a rename.

- [ ] **Step 2: Rewrite as a native RN/Expo spec**

Replace the body with a native-app contract covering: scope and platform (React Native + Expo, iOS/Android), per-company distribution with a configurable server URL, native navigation (stack + bottom tabs), screen inventory, global shell, screen specs, native component conventions mapped from web components, states, accessibility, auth (access token + refresh token in platform secure storage, direct GraphQL/REST to the instance), deep links, push as future/proposal, offline read-only cache with stale-data banner, media handling, release notes, native-only untraced proposals, open questions, and related links. Do not copy Tailwind classes or `frontend/src/` mappings.

- [ ] **Step 3: Verify native framing**

Run: `grep -nE 'frontend/src|tailwind|expo|React Native|mobile-ui\.md' docs/mobile-app-ui.md`
Expected: `frontend/src` and `tailwind` absent; `expo`/`React Native` present; no old filename.

- [ ] **Step 4: Commit**

```bash
git add docs/mobile-ui.md docs/mobile-app-ui.md
git commit -m "docs: replace mobile web spec with native app spec"
```

---

### Task 3: Update scope docs and cross-references

**Files:**
- Modify: `product.md`
- Modify: `docs/architecture.md`
- Modify: `design.md`
- Modify: `AGENTS.md`
- Modify: `README.md`

- [ ] **Step 1: Update product scope**

In `product.md`, resolve open question 8 to "responsive web + optional native companions" and add a short delivery note that native apps are opt-in per company, never internet-public.

- [ ] **Step 2: Update architecture**

In `docs/architecture.md` §1 topology add a native client directly to GraphQL/REST with secure-storage bearer tokens; in §11 remove "mobile native apps" from the ruled-out list; add a short "Native clients" section stating the BFF/cookie path is browser-only and push remains out of v1.

- [ ] **Step 3: Update design, AGENTS and README links**

In `design.md`, replace all `docs/mobile-ui.md` links with `docs/mobile-app-ui.md` and clarify that its mobile-shell guidance is responsive web, with native shell guidance coming from the new doc. In `AGENTS.md` repo layout and `README.md` related docs, rename the mobile spec entry and add the responsive-web description.

- [ ] **Step 4: Verify no stale references**

Run: `grep -rn 'mobile-ui\.md' . --exclude-dir=.git --exclude-dir=node_modules || echo CLEAN`
Expected: `CLEAN`.

- [ ] **Step 5: Commit**

```bash
git add product.md docs/architecture.md design.md AGENTS.md README.md
git commit -m "docs: allow native companions and update UI spec links"
```

---

### Task 4: Design status and full verification

**Files:**
- Modify: `docs/responsive-web-and-native-docs-design.md`
- Add: `docs/responsive-web-native-docs-plan.md` (currently untracked)

- [ ] **Step 1: Mark design implemented and commit plan**

Set the design status to `implemented`; commit the plan doc as-is.

- [ ] **Step 2: Verify the full repo**

Run: `just verify`
Expected: PASS — backend tests/build and frontend tests/build green (docs-only change).

- [ ] **Step 3: Commit**

```bash
git add docs/responsive-web-and-native-docs-design.md docs/responsive-web-native-docs-plan.md
git commit -m "docs: record responsive web and native docs decisions"
```
