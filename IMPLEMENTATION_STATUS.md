# Astrivo Implementation Status

Last updated: 2026-12-28
Platform: **Astrivo — A Universe Where Chats and Voices Meet**

This delivery intentionally trims the repository to the core product loop:
**account → Hub → room → persisted chat → voice/video → permissions**.

## Completed Areas

### Core vertical slices retained
- **Auth**: register, login (email or username), logout, session cookie verification.
- **Hubs**: create, invite-link join, leave, delete (owner confirmation), invite preview/create/revoke, member listing, role assignment, kick, ban, unban.
- **Rooms**: categories and text/voice rooms with server-side permission checks and room-level permission overrides.
- **Persistent chat**: HTTP history/send/edit/delete and authenticated Socket.IO realtime delivery, client nonce deduplication, outbox fan-out, read cursors, typing indicators.
- **Voice/video/screen**: LiveKit token issuance with least-privilege grants; honest unconfigured-media state; disconnect endpoint; server-authorized grants.
- **Settings**: profile editing, password change, display preferences (`theme`, `reducedMotion`, `messageDensity`).
- **Audit**: internal `audit_logs` records for administrative actions (no audit UI/API).
- **Health endpoints**: web live/ready and realtime gateway live/ready.

### Removed from the earlier over-built scope (files, routes, APIs, schema and UI)
- Direct messages and conversations, notifications, blocks, search, discovery/public Hubs, friends, activity feed.
- Public profiles (`/u/[username]`), future pages (`orbits`, `pulse`, `nova`, `spaces`, `constellations`), platform `/admin` and `/admin/trust`.
- Marketing pages (`features`, `help`, `status`), Hub `events`, `media`, `welcome`, `report`.
- Hub admin `analytics`, `appearance`, `audit`, `integrations`, `moderation`, `ownership`.
- Hub timeouts (`hubTimeouts`), `moderationActions` / `moderationReports`, message reactions and replies.
- Auth extras: email verification (and `emailVerifiedAt`), forgot/reset password, auth challenge, dev mailbox, `nodemailer`.
- Settings extras: privacy/sessions, notifications, accessibility, blocked users, data export/deletion request.
- Feature flags (`featureFlags()`, all `FEATURE_*` env vars) and removed email env vars.
- Hub `visibility` (Hubs are now invite-only everywhere) and realtime presence (`presence:set` / `presence:changed`).
- Unused schema tables/enums and stale dependencies (`nodemailer`, `@types/nodemailer`), with lockfile updated.
- Removed permissions: `hub.audit.view`, `moderation.view`, `moderation.report`, `message.react`, `message.attach`, `voice.moderate`.

### Database
- `packages/database/src/schema.ts` trimmed to core tables.
- Fresh initial migration generated at `packages/database/migrations/0000_sparkling_proemial_gods.sql` (20 tables).
- `packages/database/src/seed.ts` updated to match the trimmed schema (3 demo Hubs, 5 accounts, sample messages, invites).

### Configuration and docs updated
- `.env.example`, `README.md`, `DEPLOYMENT.md`, `LOGIN_CREDENTIALS.md`, `22_ENVIRONMENT_CONFIGURATION.md` updated for trimmed scope/config.

## Verification

| Command | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 5 test files, 32 tests passed, 0 failed. |
| `pnpm db:generate` | **PASSED** | Generated fresh migration for 20 trimmed tables. |
| `pnpm build` | **FAILED (guard)** | Next.js compiled and listed all 53 routes, then exited 1 with its built-in security advisory recommendation to upgrade `next` (16.4.3). No app compilation/type errors. |
| `CONFIRM_DB_RESET=yes pnpm db:reset` | **BLOCKED** | Local PostgreSQL at `127.0.0.1:55432` was not running (`ECONNREFUSED`). Migration/seed execution against a live DB therefore not verified in this session. |

## Decisions
- Dropped email verification/reset completely; registration logs the user in directly.
- Bans are permanent from the API/UI; `hubBans.expiresAt` remains nullable in schema for compatibility.
- Audit logging kept internal only (no UI/API).
- Redis remains an optional coordination layer for realtime fan-out; no feature flags remain.

## Remaining / Blocked
- Run `pnpm db:migrate` and `pnpm db:seed` against a running dev PostgreSQL to verify the regenerated migration and seed end-to-end.
- Decide whether to accept the Next.js security upgrade recommendation (`next 16.4.3`).
- Real LiveKit voice/video/screen behavior requires LiveKit credentials and browser devices; only configuration/grant logic is verified by tests.

## Performance pass (2026-12-29)

Remote Neon measurements from the dev machine showed ~250 ms per warm query and
~2 s to establish a new TLS connection, so sequential queries and idle pool
eviction dominated perceived speed. Changes made:

- `packages/core/src/access.ts`: `getHubAccess`, `getRoomAccess` and
  `getRoomAccessWithHub` now resolve Hub/membership/ban/roles/grants/member
  count (and room overrides) in **one SQL statement** instead of 3-4 sequential
  queries. `HubAccess` now carries `memberCount`.
- `packages/core/src/services/rooms.ts`: `getRoomNavigation` accepts a
  pre-resolved access record and runs rooms+overrides, categories and unread
  counts in **one parallel batch** (was 4 sequential queries).
- `packages/core/src/services/messages.ts`: message create (with idempotent
  conflict handling and outbox event), edit and delete (with outbox + audit)
  are each a **single data-modifying CTE statement** returning the full DTO,
  instead of a multi-statement transaction plus a follow-up SELECT.
- `packages/core/src/services/hubs.ts`: `createHub` batches role, permission
  and category inserts (~20 queries down to a handful).
- `packages/core/src/services/roles.ts`: `listRoles` resolves roles and allowed
  permissions in one query; `listMembers`/`listInvites`/`listRoles` accept
  preloaded Hub access.
- Web layouts/pages: request-cached `getHubAccessCached` and `getMeCached`
  shared across layout + page; admin/invite/rooms/members pages pass the
  already-loaded access instead of re-querying; room pages no longer wait for
  the sidebar navigation query before loading room access/history.
- `packages/database/src/index.ts`: pool keeps TCP connections alive
  (`keepAlive`, 5 min idle timeout) and `warmPool()` pre-opens connections at
  server start (wired through `apps/web/src/instrumentation.ts` and the
  realtime gateway).
- Realtime gateway marks outbox rows published off the sender ack path (client
  already deduplicates by message id).

### Verification (this pass)

| Command | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 5 test files, 32 tests passed, 0 failed. |
| Neon read/write smoke (rolled-back transaction) | **PASSED** | `getHubAccess`, `getRoomAccess`, `getRoomNavigation`, `listRoles`, `listMembers`, `createRoomMessage` (fresh + duplicate), `editRoomMessage`, `deleteRoomMessage` (+ outbox/audit rows), `createHub` (5 roles/71 grants/2 categories/2 rooms) all returned expected data; transaction was rolled back, no data persisted. Warm single-statement access query ~260 ms; message create ~540 ms (2 round trips). |

## Light theme & UI consistency pass (2026-12-29)

Replaced the dark default / dual-theme presentation with one consistent light
palette and removed decorative gradients and image-like preview artwork.

- `apps/web/src/app/globals.css`: single warm-paper light token set on `:root`
  with one deep-blue accent (`--ast-accent: #2e4a7d`, `--ast-accent-hover`),
  dark ink/muted text, semantic status colours, `--ast-media` for video
  stages, softened raised/pressed/overlay shadows. Removed the dark palette.
  Border token darkened to `#8a7f70` so control outlines meet 3:1 contrast.
- `apps/web/src/app/layout.tsx`: HTML renders with `data-theme="light"`,
  inline script locks light theme, `themeColor` and SVG favicon/logo colours
  aligned with the light accent.
- `apps/web/src/lib/theme.ts` / `preferences-sync.tsx`: stored or account
  `dark`/`system` preferences normalise to light; density and reduced-motion
  preferences are still applied.
- Removed the radial-gradient overlays from `(auth)/layout.tsx` and
  `(public)/page.tsx`; rewrote the landing page as tokenised sections
  (hero, pillars, steps, CTA) without fake workspace imagery or gradients.
- Consistent semantic surfaces across app shell, Hub sidebar, chat, voice,
  settings, members, invites, admin and dialogs: `bg-surface` cards/headers/
  composers, `bg-canvas` recessed areas, `bg-sidebar`/`bg-rail` chrome,
  `bg-accent/10 text-accent` active nav/selected states, `border-line/30–35`
  separators and full `border-line` control outlines with `border-focus` focus.
- Replaced hard-coded avatar colour swatches and raw avatar border colours
  with tokenised initials avatars; replaced `bg-black/60` video backdrop with
  `bg-media`; unified button destructive/primary hover and badge/alert/toast
  tone styling; normalised heading weights and admin stats typography.
- Verified WCAG AA contrast for key pairings in the new palette: body text
  14.55:1, secondary 7.94:1, muted ≥5.1:1 on standard surfaces (4.52:1 on
  active), accent 7.99:1 on canvas / 8.65:1 on surface, white on accent 8.78:1,
  status colours 5.98–7.02:1, focus ring ≥8.54:1, border 3.57:1 on canvas.
- Removed the inline theme `<script>` from `layout.tsx` (React 19 errored on
  script tags rendered in client components; the static `data-theme="light"`
  attribute already enforces the palette) and updated `PreferencesSync`.
- Fixed SSR/hydration date mismatches: `lib/utils.ts` uses fixed `en-US`
  formatting with UTC for date-only values, `invites-panel` now uses
  `formatDate`, and chat time/day labels use `suppressHydrationWarning` for
  local-time display.

### Verification (this pass)

| Command | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 5 test files, 32 tests passed, 0 failed. |
| Dev server HTTP smoke (`localhost:3000`) | **PASSED** | `/` and `/sign-in` returned 200 with `data-theme="light"` and zero `radial-gradient` occurrences; signed-in requests to `/home`, `/hubs`, `/settings/profile`, Hub home, text room, voice room and members returned 200 with expected content; owner admin returned 200 and non-admin admin returned 307 to the Hub home (authorization preserved). |
| `pnpm build` | **BLOCKED (unchanged)** | Still exits 1 on Next.js 16.4.3's security advisory guard; no UI compile errors seen. |

## Free deployment guide (2026-12-29)

Added root `FREE_DEPLOYMENT_GUIDE.md` with a complete step-by-step $0 deployment path:
Render Free Docker web service (Next.js + Socket.IO + Caddy on one hostname), Neon
Free PostgreSQL, and optional LiveKit Cloud Build for voice/video/screen share.

Documented prerequisites, free-tier limits (idle spin-down, 512 MB RAM, 750 instance
hours, Neon 100 CU-hours/1 GB, Render Postgres 30-day expiry avoided via Neon), the
required Next.js security upgrade, Neon connection-string guidance, local migration
commands for bash/PowerShell/cmd, secret generation, exact Render fields and environment
variables, health/socket/browser verification, updates/migrations/custom domains,
troubleshooting, Docker Hub fallback, and security checklist.

### Verification (guide research pass)

| Check | Result | Details |
| --- | --- | --- |
| Patched Next.js build in throwaway worktree | **PASSED** | Temporary detached worktree upgraded `next` and `eslint-config-next` to `16.5.3`; `pnpm --filter @astrivo/web build` succeeded (main repo remains on 16.4.3 and still needs the guide's Step 0 upgrade). |
| Patched typecheck/lint/tests in throwaway worktree | **PASSED** | `pnpm typecheck` 0 errors, `pnpm lint` 0 errors, `pnpm test` 5 files / 32 tests. |
| Docker image build (patched worktree) | **PASSED** | `docker build --build-arg NEXT_PUBLIC_REALTIME_URL= -t astrivo:deploy-test .` succeeded; Caddy + Next.js + gateway started. |
| 512 MB container boot smoke | **PASSED** | With `--memory=512m`, `/api/v1/health/live` and `/health/live` returned 200, Socket.IO polling handshake returned `0{"sid":...}`, idle memory ~234 MiB. Database-backed ready checks were intentionally not exercised (no production DB). |
| Windows local Docker line-ending check | **FIXED IN GUIDE** | CRLF `deploy/start.sh` from a Windows worktree checkout caused exit 127 (`astrivo-start: not found`); documented `sed -i 's/\r$//' deploy/start.sh` for Windows local Docker fallback. Render's Linux checkout uses LF. |

## Hub name search (2026-12-29)

Added a search option on **Your Hubs** (`/hubs`) to find the signed-in user's Hubs by
name. Hubs remain private to their members because there is no public Hub directory;
the search query is scoped by active membership on the server.

- `packages/contracts/src/index.ts`: added `hubSearchQuerySchema` (trimmed, max 80 chars).
- `packages/core/src/services/hubs.ts`: `listHubs` accepts an optional name query,
  case-insensitive `ILIKE` substring match with `%`/`_`/`\` escaped as literals.
- `apps/web/src/app/api/v1/hubs/route.ts`: `GET /api/v1/hubs?q=<name>` filters the
  viewer's active Hubs; response shape remains an array of `HubSummaryDto`.
- `apps/web/src/components/hub/hub-search-list.tsx`: accessible search field with
  clear button, debounced API requests, loading/error/retry states, result count and
  no-match empty state; `/hubs` uses it when the user has at least one Hub.
- `tests/contracts.test.ts`: covers trimming, empty, 80-char and overlong search terms.

### Verification (search pass)

| Command | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 5 test files, 33 tests passed (1 new Hub search schema test). |
| Local API/UI smoke (`localhost:3000`) | **PASSED** | Signed in as demo user: `GET /api/v1/hubs` returned 3 Hubs; `?q=STUDY` returned only `Study Circle` (case-insensitive); `?q=%` returned none (wildcard escaped); 81-char query returned 400; unauthenticated request returned 401; `/hubs` SSR HTML contains the "Search Hubs by name" label and input. |
