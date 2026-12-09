# AGENTS.md — Working in the Chafgram repo

Guidance for AI agents (and humans) contributing to this repository. Read this first, then
[`product.md`](product.md) for what Chafgram is and [`design.md`](design.md) for how it
looks and behaves.

## What this is

Chafgram is an **open-source (MIT), self-hosted private social platform for companies**
(short video, watch, posts, comments, follows, direct messages). See `product.md` — do not
assume public-social-network semantics anywhere in the codebase.

## Repository layout

```
backend/    Backend Gradle workspace (wrapper + settings); Spring Boot 4 (Java 21) service in backend/api/ and dev-fixture seeder in backend/seed/, package io.github.james5635.chafgram
frontend/   TanStack Start (React 19, Vite, Tailwind v4) app — file-based routing
compose.yaml  Local dev MySQL 8.0 (dev-only throwaway credentials)
config/     Dev service config (Garage object-storage config)
scripts/hooks/pre-push  Tracked git hook source (installed by just bootstrap)
docs/functional-requirements.md  Functional requirements (FR)
docs/business-rules.md  Business rules (BR)
docs/architecture.md  Architecture (system design)
docs/development-workflow.md  Setup, dev loop, DB, testing, verification
product.md  Product definition (what/who/why, goals, non-goals)
design.md   Design system (tokens, components, motion, a11y)
docs/design-tokens.md  Token reference (palette anchors, ramps, semantic aliases, shadcn bridge)
docs/web-ui.md   Responsive web UI spec (desktop/tablet + mobile web tracks)
docs/mobile-app-ui.md  Native app UI spec (React Native/Expo, proposal)
docs/superpowers/  Git-ignored local designs and plans from superpowers skills (not shipped)
README.md   Human-facing overview and quick start
.agents/    Agent tooling/skills — tracked in the repo, dev-only, never shipped
```

`.agents/` holds local agent skills. It is versioned so every contributor gets the
same toolkit, but it is **not** part of the product: no backend or frontend code
may depend on it, and it must not be bundled into deployable artifacts (jar,
`.output/`, container images).

## Commands

A `justfile` at the repo root wraps common dev tasks — `just` lists them,
`just dev` runs backend + frontend (run `just mysql` first for the database), `just test` runs the test suites, `just verify` runs just test + just build.
Per-package recipes live in `backend/justfile` and `frontend/justfile` — `just install`
is a root alias for `backend::install` + `frontend::install`. Run `just bootstrap` once after
cloning to install the tracked pre-push hook (`scripts/hooks/pre-push`), which runs
`just verify` before every push. The raw commands below remain the source of truth.

### Backend (`backend/`)

```bash
just mysql                 # start local MySQL 8.0 via compose.yaml, wait for healthy (stop with: docker compose down)
just seed                  # populate an empty migrated dev DB via the backend/seed Gradle subproject (fixtures via :api services; no seed SQL)
docker compose up -d       # start MySQL AND Garage (S3-compatible dev object storage, bucket chafgram-media)
docker compose up garage-init   # one-shot: layout assign, dev key import, bucket create, permissions — idempotent
./gradlew :api:bootRun     # run dev server (default port 8080; schema must exist — run just migrate first)
./gradlew :api:test        # run tests (hermetic — Testcontainers MySQL)
just migrate               # apply Flyway migrations only, no data wiped
just db-reset              # drop all objects in the dev DB schema via Flyway clean (WIPES data)
./gradlew :api:bootJar     # build jar (backend/api/build/libs/)
```

`just dev` / `just backend::dev` / `just frontend::dev` do not start the database — run `just mysql` first.

- Requires JDK 21. Local dev MySQL runs via `compose.yaml`; the datasource in
  `application.properties` defaults to the compose dev credentials
  (`chafgram` / `chafgram`, db `chafgram`, overridable via `SPRING_DATASOURCE_*` env
  vars or a git-ignored `.env`/profile). Never commit real credentials.
- Dev object storage: Garage (S3-compatible API on `http://localhost:3900`, region
  `garage`, bucket `chafgram-media`, dev key + secret in `scripts/garage-init.sh`).
  Bucket/layout/key are created by `garage-init` on first run — re-running is safe.
  The backend is the default media backend (`S3MediaStorage`); override with
  `CHAFGRAM_MEDIA_BACKEND=local` for filesystem storage. S3 settings come from
  `CHAFGRAM_MEDIA_S3_ENDPOINT`, `CHAFGRAM_MEDIA_S3_BUCKET`, `CHAFGRAM_MEDIA_S3_REGION`,
  `GARAGE_ACCESS_KEY` and `GARAGE_SECRET_KEY`. Integration tests force `local`.
- `./gradlew :api:test` is hermetic: it starts a throwaway MySQL 8 container via
  Testcontainers (one per test JVM, Docker must be running). The dev database is never
  touched — no `just seed` afterwards. Test-only config lives in
  `backend/api/src/test/resources/application-test.properties` (profile `test`); never add a
  test-scoped `application.properties`, it shadows the main one on the classpath.
- Identity Backend modules implemented: `identity` (users/workspace/auth token pairs/account
  flows, REST `/api/v1`), `social` (posts/comments/reactions/follows/feed/search + GraphQL at
  `/graphql`), `messaging` (1:1 + groups, REST), `notifications`, `moderation`
  (reports + audit log), `media` (upload/bytes + in-app async video pipeline), `mail`
  (account mail: logging fallback by default, SMTP opt-in). See `docs/architecture.md`
  for the system design.
- Account mail (email verification, password reset — FR-1.7) is opt-in: unless
  `CHAFGRAM_MAIL_SMTP_ENABLED=true`, mail is written to the app log (no outbound call,
  BR-10.1). `CHAFGRAM_APP_URL` builds the links in those mails.
- Video processing runs in-app: `ffmpeg`/`ffprobe` must be on `PATH` for videos to
  reach `status='ready'`; images are unaffected.
- Actuator has its own security chain: `/actuator/health` is public, `/actuator/info`
  and `/actuator/metrics` are admin-only with HTTP Basic (anonymous → 401).
- Authentication is stateless: short-lived HS256 access JWTs (`sub`, `iat`, `exp`,
  `iss`, `aud`, `roles`) go in `Authorization: Bearer ...` and are validated by
  Spring Security's resource server. Opaque refresh tokens are stored only as
  SHA-256 hashes in `refresh_tokens` and travel only in the HttpOnly
  `chafgram_refresh` cookie (path `/`, `SameSite=Strict`, `Secure` by default
  outside dev/test). No HTTP sessions or CSRF tokens are created.
- Auth endpoints: `POST /api/v1/auth/login` (username or email + password),
  `/refresh` (rotates the row and returns a new pair), `/logout` (bearer + cookie;
  revokes the row and clears the cookie). **Any** presented revoked refresh row
  returns 401 and never mints a new token; family-wide revocation applies only
  to rows revoked without `replaced_by` (logout/suspected theft). Rotation is
  atomic — a concurrent loser gets 401, not a second live token chain.
- Token config (see `.env.example`): `CHAFGRAM_JWT_SECRET` (≥32 bytes; dev
  throwaway default, production must override), `CHAFGRAM_JWT_ISSUER`,
  `CHAFGRAM_JWT_AUDIENCE`, `CHAFGRAM_ACCESS_TTL` (15m),
  `CHAFGRAM_REFRESH_TTL` (14d), `CHAFGRAM_COOKIE_SECURE`,
  `CHAFGRAM_MEDIA_URL_TTL` (1h). Role claims can be up to one access TTL stale;
  domain services still re-check member status on writes.
- Media bytes: `GET /api/v1/media/{id}/signed-url` (bearer) issues a URL with
  `exp`/`sig` and the viewer id, valid for at least 1h (expiry rounded out to a
  5-minute browser-cache bucket so a refresh reuses the cached bytes); `GET /api/v1/media/{id}/bytes?…`
  validates it without a bearer. Signing never touches the refresh token.
- Public endpoints by design: `GET /api/v1/workspace`, `POST /api/v1/bootstrap`
  (first admin only, no members yet), `POST /api/v1/register` (open
  registration), `/api/v1/auth/**`, and signed media bytes. `/graphql` and `/graphiql` are public at the HTTP boundary:
  GraphQL authorization stays in resolvers (HTTP 200 + `errors[]`); token
  validity failures are filter-level 401. Admin-only: member role/status
  actions. Method security (`@PreAuthorize`) + service
  layer checks; suspended members can sign in but cannot write (`MemberAccess`).
- GraphQL client codegen (DGS) runs on `generate` against
  `src/main/resources/graphql-client/` → `build/generated/sources`, package
  `io.github.james5635.chafgram.codegen`. Generated code is not committed source you hand-edit.
- The single source of truth for the database schema is `backend/api/src/main/resources/db`
  (Flyway migrations live in `db/migration/` as `V<n>__snake_case.sql` and are the schema
  of record). `spring.jpa.hibernate.ddl-auto` is `validate` — Hibernate never creates or
  updates; Flyway owns the schema.
  Baseline: `V1__init.sql`; `V2` aligns media position columns; `V3` adds
  `users.email_verified_at` (FR-1.7); `V4` adds `media_assets.thumbnail_key`;
  `V5` creates `refresh_tokens`; `V6` drops the WebAuthn tables.
- Both `spring-boot-starter-webmvc` and `-webflux` are present; prefer the MVC/servlet path
  unless a reactive endpoint is explicitly needed.

### Frontend (`frontend/`)

```bash
pnpm install
pnpm run dev               # dev server on port 3000
pnpm run generate          # GraphQL codegen (also run by `just generate`)
pnpm run build             # production build (also regenerates the route tree)
pnpm run preview           # serve the production build
```

- Routes are files in `src/routes/`; `src/routeTree.gen.ts` is **generated — never edit
  it**. Add a route by adding a file; the tree regenerates on dev/build.
- **Backend access goes through the BFF.** `src/lib/backend-proxy.ts` is the only module
  that talks to the Spring Boot API; server functions (`graphqlRequest`,
  `loginRequest`, `logoutRequest`, `uploadMedia`) wrap it. Never `fetch` the backend
  from a component, and never expose the backend URL to the browser. The BFF always
  egresses through the same-origin `/_backend` reverse proxy: Vite provides it in dev
  (`vite.config.ts`, target from `CHAFGRAM_API_URL`), the deployment host in production.
- **Bearer tokens and refresh are handled by the BFF.** The browser keeps the access
  token only in memory and attaches it to every server-function call; `backend-proxy.ts`
  forwards it as `Authorization` and never relays other browser cookies. On a backend
  401 it exchanges the HttpOnly refresh cookie once, relays the rotated `Set-Cookie`,
  and retries the original request once with the new bearer. A second 401 clears the
  token and requires sign-in — do not bypass that single retry.
- **GraphQL:** operations live in `src/graphql/*.graphql`; `just generate` regenerates
  `src/generated/graphql.ts` from the backend schema (git-ignored — never hand-edit).
  Read with Apollo `useQuery`, write with `useMutation`; the client is provided once in
  `src/routes/__root.tsx`.
- Styling is Tailwind v4 (CSS-first, via `@tailwindcss/vite`) plus design tokens in
  `src/styles.css`. Use the tokens (`--lagoon`, `--sea-ink`, …), not raw hex; see
  `design.md`.
- **shadcn-first UI (mandatory):** every UI element must come from shadcn/ui primitives in
  `frontend/src/components/ui/` or be added with the shadcn CLI (`pnpm dlx shadcn@latest
  add`). Before writing UI, load the `shadcn` AI skill
  (`.agents/skills/shadcn/SKILL.md`) and search the registries (`pnpm dlx shadcn@latest
  search`) before inventing anything; use `pnpm dlx shadcn@latest docs <component>` for the
  canonical API. Compose shadcn primitives for screens; hand-roll a component only when
  mandatory (no shadcn or registry component fits) and record why in the spec. The only
  app-level wrappers are `BusyOverlay`, `BootSkeleton` and `AppShell` (see `docs/web-ui.md`
  §5); everything else composes shadcn primitives. Theme shadcn through the existing design
  tokens so the UI stays consistent with shadcn/ui.
- **Loading and action states:** assign one primary UI pattern to each loading state; don't
  specify multiple competing patterns for the same component or action. Use skeleton screens
  for feed, search results, profile content, notification lists, conversation/message lists,
  and comment queries. Use optimistic UI for post like/unlike and comment submission. Use a
  loading overlay for login, post submission in either composer, and sending a message. Use a
  spinner for Mark all notifications read. Use a progress bar for media upload only when real
  progress is available; never invent a percentage. Automatic work such as marking a
  conversation read gets no loading pattern. `src/components/BusyOverlay.tsx` implements the
  regional loading overlay: a
  `relative` root carries `aria-busy`, its content subtree gets `inert` while busy, and the
  `aria-hidden` overlay (`absolute inset-0`, token surface + spinner + action label) sits
  outside the inert subtree. The announcement comes from a permanently mounted `sr-only`
  `role="status" aria-live="polite"` sibling of the `aria-busy` root (fragment, no DOM
  wrapper), never from a descendant of that root — otherwise `aria-busy` can defer the
  announcement until the overlay is gone. `src/hooks/useBusy.ts` supplies a busy flag and a
  re-entry-guarded `run`. See `design.md` and `docs/web-ui.md` for the screen-level mapping.
- Light/dark/auto theming: inline `THEME_INIT_SCRIPT` in `src/routes/__root.tsx` sets
  `data-theme` on `<html>` before paint; mode persists in `localStorage["theme"]`. Keep
  them consistent if you touch either.
- Devtools (TanStack Router/Devtools) render in the corner in dev; leave them out of any
  production-only code paths you author.
- `frontend/AGENTS.md` contains an `intent-skills` block: before substantial work here,
  run `pnpm exec intent list` and load a matching local skill if one exists.

## Conventions

- **Java:** 21, Lombok for boilerplate, constructor injection, records for DTOs where
  practical. Keep the base package `io.github.james5635.chafgram`. Each module is
  split into `controller/` (resolvers + REST controllers), `service/`,
  `repository/`, `utils/` and `dto/`; JPA entities/enums stay in the module root.
  Put new classes in the matching layer — do not flatten them back into the root.
- **API surface:** GraphQL-first — everything goes through `/graphql` (social, identity,
  workspace, messaging, moderation). REST only for the documented keep-list in
  `docs/architecture.md` (auth endpoints, media upload/bytes/signed URLs, multipart
  message sends, Actuator).
  Resolver classes carry class-level `@PreAuthorize("isFullyAuthenticated()")`; only
  explicitly public operations carry `permitAll()` (workspace branding query).
  Authorization failures return HTTP 200 + `errors[]` with `extensions.classification`;
  token validity failures are 401 — tests must assert on `$.errors` for the former,
  not the status code.
- **Frontend:** TypeScript strict; function components; colocate components in
  `src/components/`; routes thin, components dumb; server logic via TanStack Start server
  functions, not ad-hoc fetch wrappers.
- **UI colour:** use the established palette and semantic tokens in
  `frontend/src/styles.css` (`design.md` §5) — dominant `#F8FAFC` Slate White for
  backgrounds and large surfaces, secondary `#0F172A` Deep Charcoal for typography,
  navigation and structure, accent `#2563EB` Royal Blue selectively for primary actions,
  interactive elements and highlights. The 60-30-10 split is a guiding principle, not a
  strict requirement: prioritise hierarchy, usability, contrast and accessibility. Use
  semantic colours for success/warning/error/info, and allow extra shades where a
  component needs them (charts, data visualisation, status indicators, illustrations) as
  long as they do not conflict with the visual identity. Prefer tokens and reusable
  components over hardcoded values, and keep colour usage consistent across screens.
- **Commits:** `<type>(<scope>): <subject>` — e.g. `feat(backend): add refresh-token
  rotation`, `fix(db): align media position columns with entity mappings`,
  `docs(docs): split plans into FR/BR`. Types: `feat`, `fix`, `docs`, `refactor`,
  `test`, `chore`, `build`, `ci`. Scope: the area touched (`backend`, `frontend`, `db`,
  `docs`, `justfile`, …). Subject is imperative with no trailing period; describe
  *why*, not just *what*. PR titles follow the same format.
- **Imports:** Never use fully-qualified class names (FQCN) inline. Always import the class and use the simple name.
  - Test utilities: `import org.springframework.mock.web.MockMultipartFile;` → `new MockMultipartFile(...)`
  - All other code: same rule — import, don't FQCN.
  - Avoid `org.springframework.mock.web.MockMultipartFile` inline anywhere.
- **SDD (spec-driven development) is mandatory for non-trivial changes.** No feature,
  behavior change, refactor, or schema change is built before its spec is written and
  approved and its plan exists. The flow uses the bundled skills in `.agents/skills/`:
  `brainstorming` (approaches + open questions; the human picks one) → design doc →
  human approval → `writing-plans` (bite-sized TDD tasks) → `subagent-driven-development`
  or `executing-plans` → `requesting-code-review` → `finishing-a-development-branch`.
  Trivial changes (typos, one-line fixes) may skip the spec/plan but still ship tests.
- **Superpower skill documents:** when a superpowers skill calls for a design doc or an
  implementation plan, write the design to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`
  and the plan to `docs/superpowers/plans/YYYY-MM-DD-<topic>-plan.md`. This directory is
  git-ignored on purpose — do not commit these working documents. Shippable product specs
  still belong in tracked files such as `docs/web-ui.md` and `docs/mobile-app-ui.md`.
- **Docs-first for direction:** if a change contradicts `product.md`/`design.md`, update
  the doc in the same change or flag it — don't fork the truth in code.

## Testing (mandatory)

**Every implementation ships with tests in the same change.** There is no "tests later".
This applies to new features, bug fixes, refactors, config/build changes that alter behavior,
and any other code change that can regress. A change without tests is not done.

- **Frontend (`frontend/`):** Vitest + React Testing Library (`jsdom`). Colocate tests as
  `*.test.ts` / `*.test.tsx` next to the source they cover. Mock TanStack Router's `Link`,
  `useLocation`, and `useParams` to render components in isolation (see
  `src/components/PostCard.test.tsx`, `src/routes/-screens.test.tsx`). Cover the happy path,
  visible states/disabled states, and user interactions (typing, clicking chips/tabs/buttons).
  Run `just frontend::test`.
- **Backend (`backend/`):** JUnit + MockMvc integration tests against Testcontainers MySQL
  (hermetic). Cover success, validation/authorization failures, boundary cases, and GraphQL
  `errors[]` extensions where relevant. Add or update a test for every endpoint/resolver or
  service-rule change. Run `just backend::test`.
- **Shared helpers/pure logic:** these are the easiest tests to write — extract a predicate
  or mapper and unit-test it directly (e.g. `src/lib/public-paths.test.ts`). Do not hide
  behavior inside a component just because it is hard to test.
- **What a test must prove:** the new behavior works; the old behavior it replaced does not
  regress; error and empty states are handled; accessibility-relevant labels/roles where the
  UI changed. Assert on observable output, never on implementation details.
- **Bug fixes:** write a failing test that reproduces the bug first, then make it pass. The
  regression test stays in the suite permanently.
- **Verification:** run `just verify` (tests + builds) only when the change can affect shipped
  behavior, or when you are about to declare a non-trivial change done or push it. While
  iterating, run the focused tests instead (`just backend::test`, `just frontend::test`, or a
  single test file). The pre-push hook installed by `just bootstrap` still enforces
  `just verify` before every push; never disable or skip it without saying so.
- **Docs-only changes** (markdown, specs, AGENTS.md updates) are exempt from code tests and
  from `just verify`; run it only when the docs describe shipped behavior that changed in the
  same work.

## Guardrails

- Never commit secrets (`application.properties` with real credentials, `.env`, keys).
  Use env vars or local, git-ignored profiles.
- Don't commit build output: `backend/build/`, `backend/api/build/`, `frontend/.output/`, `dist/`,
  `node_modules/`.
- Don't vendor fonts/CDN assets silently; the app currently loads Google Fonts via
  `styles.css` `@import` — flag it if self-hosting is needed for offline deployments
  (it will be, for on-prem air-gapped installs — see product.md delivery model).
- No telemetry/analytics without explicit, opt-in configuration. Chafgram's promise is
  that company data stays with the company.
- Treat `HELP.md` (Spring Initializr reference) as boilerplate; keep or remove, don't
  extend it.
- Ask before deleting or rewriting anything you didn't create; the repo is young but
  every file is someone's decision.
- `.agents/` is dev-only tooling: tracked, but never a dependency of the product and
  never bundled into a deployable artifact.

## Definition of done for a change

1. Tests written and committed for the change (see "Testing (mandatory)" above), including a
   regression test for any bug fix. For changes that affect shipped behavior, `just verify` is
   green (backend + frontend tests and both builds); docs-only changes need neither tests nor
   `just verify` unless they describe behavior changed in the same work.
2. Backend: `./gradlew :api:test` green; migration (if any) is forward-only and reversible by a
   documented restore; OpenAPI/GraphQL schema updated where applicable.
3. Frontend: `pnpm run build` clean; new UI verified in light/dark/auto; keyboard focus
   visible; tokens used, not magic values.
4. Docs updated (`README.md`, `product.md`, `design.md`, this file) if behavior, scope, or
   decisions changed.
5. No secrets, no generated files in the diff.
