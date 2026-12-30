# Astrivo Implementation Status

Last updated: 2026-12-29
Platform: **Astrivo — A Universe Where Chats and Voices Meet**

This delivery intentionally trims the repository to the core product loop:
**account → Hub → room → persisted chat → voice/video → permissions**.

## Completed Areas

### Core vertical slices retained
- **Auth**: register, login (email or username), logout, session cookie verification.
- **Hubs**: create (private by default or public), visibility management, invite-link join, public directory join, leave, delete (owner confirmation), invite preview/create/revoke, member listing, role assignment, kick, ban, unban.
- **Discovery & Search**: `/search` directory of available public Hubs, Hub name search, people search by username/display name, `/u/[username]` public profiles, `/discover` alias.
- **Rooms**: categories and text/voice rooms with server-side permission checks and room-level permission overrides.
- **Persistent chat**: HTTP history/send/edit/delete and authenticated Socket.IO realtime delivery, client nonce deduplication, outbox fan-out, read cursors, typing indicators.
- **Voice/video/screen**: LiveKit token issuance with least-privilege grants; honest unconfigured-media state; disconnect endpoint; server-authorized grants.
- **Settings**: profile editing, password change, display preferences (`theme`, `reducedMotion`, `messageDensity`).
- **Audit**: internal `audit_logs` records for administrative actions (no audit UI/API).
- **Health endpoints**: web live/ready and realtime gateway live/ready.

### Removed from the earlier over-built scope (files, routes, APIs, schema and UI)
- Direct messages and conversations, notifications, blocks, friends, activity feed.
- Future pages (`orbits`, `pulse`, `nova`, `spaces`, `constellations`), platform `/admin` and `/admin/trust`.
- Marketing pages (`features`, `help`, `status`), Hub `events`, `media`, `welcome`, `report`.
- Hub admin `analytics`, `appearance`, `audit`, `integrations`, `moderation`, `ownership`.
- Hub timeouts (`hubTimeouts`), `moderationActions` / `moderationReports`, message reactions and replies.
- Auth extras: email verification (and `emailVerifiedAt`), forgot/reset password, auth challenge, dev mailbox, `nodemailer`.
- Settings extras: privacy/sessions, notifications, accessibility, blocked users, data export/deletion request.
- Feature flags (`featureFlags()`, all `FEATURE_*` env vars) and removed email env vars.
- Realtime presence (`presence:set` / `presence:changed`). Hub `visibility` was reintroduced for discovery on 2026-12-29 with existing Hubs defaulting to private; invite-only remains the default for new Hubs.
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

## Hub name search (2026-12-29) — superseded

> Superseded by **Discovery & Search** below. The own-Hub-only filter on `/hubs`
> was rejected as the wrong feature; its `hubSearchQuerySchema`, `?q=` handling,
> and `HubSearchList` component were removed.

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

## Discovery & Search (2026-12-29)

Implemented a server-backed discovery area where signed-in users can browse available
public Hubs, search Hubs by name, search people by username or display name, and open
public profiles. Existing Hubs migrated as `private` to preserve invite-only privacy;
owners opt in to `public` visibility from Hub management.

### Implementation

- **Database**: `hub_visibility` enum (`private` | `public`) and `hubs.visibility`
  defaulting to `private`; migration `packages/database/migrations/0001_hub_visibility.sql`.
  `packages/database/src/seed.ts` marks demo Study Circle and Code Forge public on fresh
  seed; Night Shift remains private.
- **Contracts**: visibility/search schemas and DTOs; removed the superseded
  `hubSearchQuerySchema`. `HubSummaryDto`, Hub overview and `HubAccess` now include
  `visibility`; new `HubDirectoryDto`, `UserSummaryDto`, `PublicProfileDto`,
  `SearchResultsDto`, `JoinHubResultDto`.
- **Core** (`packages/core/src/services/discovery.ts`): `searchHubs` filters public,
  non-deleted Hubs in SQL with escaped `ILIKE` patterns and bounded results;
  `searchUsers` returns only active, non-deleted users and safe fields (`id`,
  `username`, `displayName`, `color`, `bio`); `searchDirectory` scopes combined
  searches; `getPublicProfile` resolves active accounts by normalized username;
  `joinPublicHub` rejects private/missing/banned/kicked cases and assigns the member role
  transactionally with audit logging.
- **API**: `GET /api/v1/search?q=&scope=all|hubs|users` (authenticated, 60 req/min rate
  limit); `POST /api/v1/hubs/[hubId]/join` (authenticated, 20 req/min); existing
  `PATCH /api/v1/hubs/[hubId]` accepts `visibility` under `hub.manage`; `GET /hubs`
  reverted to the plain membership list.
- **UI**: `/search` (`SearchExplorer`) with all/Hubs/People scopes, live debounced
  search, discoverable public Hub cards with Join/Open actions, people results linking
  to `/u/[username]`, and loading/error/retry/empty states; `/discover` redirects to
  `/search`; `/u/[username]` public profile; Search navigation in rail and mobile drawer;
  `/hubs` simplified back to Your Hubs plus a Search Hubs link; create-Hub visibility
  selector; owner-only Hub visibility form and stat card in admin; visibility badge on
  Hub home.
- **Tests**: updated `tests/contracts.test.ts` for visibility/search schemas; added
  `tests/discovery.test.ts` for LIKE wildcard escaping.

### Verification (discovery/search pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 6 test files, 35 tests passed, 0 failed. |
| `pnpm db:migrate` | **PASSED** | Applied `0001_hub_visibility.sql` to the dev database (Neon). |
| Auth/search API smoke (`localhost:3000`) | **PASSED** | Unauthenticated `GET /api/v1/search` returned 401; unauth `/search` redirected (307). User search by username/display name (`q=mira`, `q=ALEX`, `q=demo&scope=users`) returned safe fields with no email/session data; `q=%` returned no results (wildcard escaped); 81-char query returned 400; private Hub names/search hidden (`q=study` before publish, `q=night`); non-manager `PATCH` visibility returned 403. |
| Visibility & join API smoke (`localhost:3000`) | **PASSED** | Owner toggled Study Circle public → searchable/memberCount 4; toggled private → hidden; public again → visible. Non-member (`devon-demo`) saw Study Circle with `isMember:false`; `POST /hubs/:id/join` returned `alreadyMember:false`, repeat returned `alreadyMember:true`, membership count became 5 with role `Member`, then `leave` succeeded. Joining private Night Shift returned 404. Code Forge made public by its owner. |
| SSR/UI smoke (`localhost:3000`) | **PASSED** | `/search` 200 with “Search & Discover”, “Available Hubs”, Study Circle; `/search?q=mira&scope=users` contains Mira Chen; `/u/alex-demo` 200 with display name, username and bio; missing profile 404; `/discover` reaches `/search`; `/hubs` 200; `/hubs/new` contains Visibility selector; owner admin contains “Hub visibility”/“Save visibility”; Hub home shows Public badge. |
| Browser interaction test | **NOT RUN** | Client-side debounce/join/form interactions were verified through API and SSR HTML only; no browser automation was executed in this pass. |
| `pnpm build` | **NOT RUN (known blocker)** | Main checkout remains on `next@16.4.3`, whose security advisory guard blocks production builds; upgrade to a patched release is still required. |

## Leave Hub action (2026-12-29)

Added a member-facing **Leave Hub** option on Hub home for active non-owner members,
including people who joined a public Hub from Search & Discover. Owners are told they
cannot leave their own Hub; the server keeps the same ownership guard.

### Implementation

- **UI** (`apps/web/src/components/hub/leave-hub-button.tsx`): confirmation dialog
  explains that room and message access will be lost; loading state disables repeat
  submissions; failures show both an inline alert and toast; success redirects to
  `/hubs` and refreshes the app shell.
- **Hub home** (`apps/web/src/app/(app)/h/[hubId]/page.tsx`): renders **Leave Hub** in
  the header for non-owners and adds a note in “Your access” explaining leaving and
  owner restrictions.
- **API** (`apps/web/src/app/api/v1/hubs/[hubId]/leave/route.ts`): added a 20 req/min
  per-user rate limit; existing `leaveHub` marks membership `left`, removes role
  assignments and writes a `hub.leave` audit record.

### Verification (leave action pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 6 test files, 35 tests passed, 0 failed. |
| API smoke (`localhost:3000`) | **PASSED** | Unauthenticated leave → 401; owner leave → 409 with ownership message; non-member leave → 409; public join → SSR Hub home shows Leave Hub → leave returns `left:true` → Hub absent from `/api/v1/hubs` → revisit shows unavailable → repeat leave 409; rejoin after leave succeeded, then left again to restore dev data. |
| SSR smoke (`localhost:3000`) | **PASSED** | Non-owner member Hub home contains “Leave Hub” and leaving explanation; owner Hub home omits “Leave Hub” and states the owner cannot leave. |
| Browser interaction test | **NOT RUN** | Client-side confirmation/loading/redirect flow was verified through API and SSR HTML only; no browser automation was executed in this pass. |

## Invitation link 404 fix (2026-12-29)

### Root cause

`apiFetch` already prefixes every path with `/api/v1`, but the invitation panel (and
several other client forms) passed paths that already included `/api/v1`. The resulting
requests went to `/api/v1/api/v1/...`, which returned 404 and surfaced as
“Request failed with status 404.”

### Implementation

Removed the duplicate `/api/v1` prefix from all client `apiFetch` call sites:

- Invitations: create and revoke links (`invites/invites-panel.tsx`) and invite
  acceptance (`invite/[code]/accept-button.tsx`).
- Hub settings: category creation, room creation/deletion (`admin/rooms/rooms-manager.tsx`)
  and role create/update/delete (`admin/roles/roles-editor.tsx`).
- Account settings: profile update (`settings/profile/profile-form.tsx`) and password
  change (`settings/password/password-form.tsx`).

### Verification (invitation fix pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 6 test files, 35 tests passed, 0 failed. |
| Invite API/SSR smoke (`localhost:3000`) | **PASSED** | As owner: create invite → 200 with code and invite id; list includes it; public preview valid; `/invite/:code` SSR shows Study Circle and Accept Invite; another user accepted → membership confirmed; leaver restored state; owner revoked → 200; preview then reports revoked; `/h/:id/invites` SSR renders. |
| Browser interaction test | **NOT RUN** | Client-side dialog/copy/accept flow verified through the underlying API endpoints and SSR only. |

## Voice room join and device permissions (2026-12-29)

Changed the voice room flow so entering a voice room never asks for microphone, camera
or screen permissions up front.

### Implementation

- **Room preview** (`apps/web/src/components/voice/voice-room.tsx`): the pre-join page
  shows who is currently in the room and the participant count (refreshed every 8s from
  `GET /api/v1/rooms/:roomId/voice`), with a single **Join voice room** button. The
  previous capability checkboxes and publish-on-join defaults were removed.
- **Join** (`apps/web/src/components/voice/voice-provider.tsx`): the media token still
  requests the role's publish capabilities as a ceiling, but joining only connects to
  LiveKit with microphone, camera and screen off. No device permission is requested and
  no track is published until the participant turns a control on.
- **On-demand permissions**: existing Mic, Camera and Screen controls call
  `setMicrophoneEnabled`, `setCameraEnabled` and `setScreenShareEnabled` when clicked;
  the browser asks for permission only at that point, and subsequent clicks toggle the
  track on/off. Controls stay disabled when the role's grant does not allow publishing.
- **Participants API** (`packages/core/src/services/media.ts`,
  `packages/contracts/src/index.ts`): `listVoiceParticipants` accepts a precomputed
  `RoomAccess`, and the voice room page loads initial participants server-side through
  the same authorized endpoint contract (`VoiceParticipantDto`). Only connected
  participants are recorded; merely opening the page does not add the viewer.

### Verification (voice room pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 6 test files, 35 tests passed, 0 failed. |
| Voice room API/SSR smoke (`localhost:3000`) | **PASSED** | Unauthenticated `GET /rooms/:id/voice` → 401; member request → 200 empty list; `/h/:hubId/voice/:roomId` SSR 200 with “In this room”, participant count, “Join voice room” and no checkboxes or “Publish on join”; loading the page left participants empty; `POST /media/token` returned microphone/camera/screen grants and made the user appear in the participant list; `POST /media/disconnect` removed them again. |
| Browser interaction test | **NOT RUN** | Actual browser permission prompts and WebRTC media toggles were not exercised in a browser; verified through API and SSR only. |

## Voice room screen share, camera tiles and scroll fix (2026-12-29)

- **App scroll**: the app shell is now a fixed `h-dvh` viewport with `overflow-hidden` and every main page region is a `scroll-contained min-h-0 flex-1` scroll area (home, Hubs, Hub home, members, search, public profile, settings, Hub admin, rooms, invites, voice room, mobile drawer). Main content scrolls with the mouse wheel and touch independently of the Hub sidebar.
- **Screen share card + viewer** (`voice-tile.tsx`, `voice-room.tsx`): a live screen share no longer renders the video in the participant grid. Each sharer shows a clickable card ("<name> is sharing a screen — Click to view"); clicking opens a full-overlay viewer with the live LiveKit track, a Fullscreen/Exit fullscreen button, Close, and Escape to close. The viewer closes automatically when the share stops. The shared video uses `object-contain` so the whole screen is visible.
- **Larger camera tiles**: participant tiles are now `aspect-video` with `min-h-44`; the grid is 1 column for one participant, 2 for two, up to 3 for more. Name and mic overlays sit over the video instead of shrinking it.
- **Mobile screen share**: browsers on phones/tablets do not expose `getDisplayMedia`, so a web page cannot capture the screen there. The provider now detects support with `useSyncExternalStore` and exposes `screenSupported`; the Screen button is disabled on unsupported devices with the explanation "Screen sharing is not available on this device. Use a computer to share a screen." A note near the controls and in the room help list says the same. No false success is shown.

## Voice quality, camera flip and screen-share viewing (2026-12-29)

- **Camera quality on other devices** (`voice-provider.tsx`): the LiveKit room now captures at up to 1920×1080/30 (`videoCaptureDefaults.resolution`) and publishes one full-resolution video layer (`publishDefaults.simulcast: false`, `videoEncoding` 4 Mbps/30 fps) with `adaptiveStream: false`, `dynacast: false`. Before, `adaptiveStream: true` plus the default simulcast layers made receivers subscribe to 640×360 (camera) or 960×540 (screen share) based on tile size. Headless two-participant test now receives 1920×1080 for both camera and screen share.
- **Screen share quality** (`voice-provider.tsx`): capture options request 1920×1080/30 with `contentHint: 'detail'`; `screenShareEncoding` is set to the 1080p30/5 Mbps preset so shared text stays sharp.
- **Screen share card and viewer** (`voice-tile.tsx`, `voice-room.tsx`): the share is never rendered in the grid; a clickable card opens the viewer. The viewer no longer returns null while a track is still subscribing (shows "Connecting to the screen share…") and adds an **Actual size** toggle that renders the stream at its native resolution inside a two-axis scroll container (`overflow-auto`), so viewers can scroll/pan a full-resolution share; Fullscreen and Close remain. `TrackVideo` reports video dimensions for the actual-size box.
- **Camera flip** (`voice-provider.tsx`, `voice-room.tsx`, `voice-dock.tsx`): new `switchCamera` action lists `videoinput` devices and switches via `room.switchActiveDevice`, with a `restartTrack({ facingMode })` fallback for browsers that hide the second camera; it shows "No other camera was found on this device." when only one camera exists or the switch failed. A **Flip** control appears while the camera is on (room controls and voice dock). The local preview mirrors only the front camera; a rear camera is not mirrored.
- **Scroll** (`voice-dock.tsx`, `voice-tile.tsx`): the voice dock is now hidden on the room's own page at all widths, so it no longer covers the mobile controls/scroll area; the screen-share viewer's Actual size mode is scrollable in both directions. Main-page scrolling in the voice room was re-tested in headless Chrome (desktop 1264×649 and mobile-width 500×749) with screen share active: wheel and touch drag both move the `.scroll-contained` area (scrollTop 0 → 323 / 0 → 182).
- **Verification (this pass)**: `pnpm typecheck` passed, `pnpm lint` passed, `pnpm test` passed (6 files, 35 tests). Browser smoke via headless Chrome: two accounts joined the same LiveKit room, camera + screen share started, remote camera and screen share decoded at 1920×1080, share card opened the viewer, Actual size scrolled to (688, 497) over the 1920×1080 share, Fullscreen button present; Flip with the single fake camera showed the honest "No other camera was found on this device." toast. Not verified: real front/back camera switching on a physical phone (fake device has one camera), real phone browser rendering, and `pnpm build` (known pre-existing Next.js 16.4.3 guard).

## Room join/leave sounds (2026-12-29)

### Implementation

- **`room-sound-tracker.ts`**: pure classifier for LiveKit participant events. It seeds itself with the participants present when the local client joins, so existing room members do not produce spurious "in" sounds, then returns `in` for a genuinely new remote participant and `out` for a remote participant that was present and left. It deliberately ignores the local participant's own disconnect because the provider plays the exit sound once before disconnecting.
- **`room-sound-player.ts`**: always-on player for `/audio/room_in.wav` and `/audio/room_out.wav`, using reusable `HTMLAudioElement`s (no overlapping element creation) at 0.7 volume. There is no pause, mute or preference storage: the cues are built in and mandatory. Playback is best-effort: an autoplay-policy rejection stays silent instead of breaking the voice call.
- **`voice-provider.tsx`**:
  - Joining a room plays `room_in` after the LiveKit connection is established (the joiner hears it) and seeds the tracker with the existing remote participants.
  - `ParticipantConnected` for a new remote identity plays `room_in` for everyone already in the room (and the joiner already heard the explicit cue).
  - `ParticipantDisconnected` for a remote identity plays `room_out` for everyone remaining.
  - Leaving (including switching rooms) plays `room_out` before disconnecting, so the person who quit hears it too.
  - Network drops reset the tracker without playing a "you left" cue; the remaining participants still hear the exit through their own `ParticipantDisconnected` events.
- **`voice-room.tsx` / `voice-dock.tsx`**: no sound controls. The room help list states that room sounds are built in, play in every browser in the room on join/leave, and cannot be paused.
- **Assets**: the supplied `room_in.wav` / `room_out.wav` were moved from `src/components/music assest/` to `public/audio/`. Turbopack cannot import `.wav` files from `src` (build error: "Unknown module type"), and Next serves `public` statically; the files are byte-identical and verified at `/audio/room_in.wav` and `/audio/room_out.wav` (`200`, `audio/wav`). Move them back only if a Turbopack loader is configured.

### Revision (2026-12-29, mandatory sounds)

After feedback, the Pause/Play control and its `localStorage` preference were removed. The join/leave cues are now always enabled and built in; the player module has no mute path. The tracker logic and verification commands are unchanged.

### Verification (room sounds pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across all 6 workspace packages. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 7 test files, 42 tests passed, 0 failed (7 tracker cases: seeded participants silent, new join `in`, remote leave `out`, local leave ignored, no repeats, pre-settlement silence, reset/fresh session). |
| `pnpm build` | **PASSED** | Next 16.4.3 Turbopack compiled successfully and listed all routes; exit 0. |
| Static audio serving (`next start`, `localhost:3000`) | **PASSED** | `GET /audio/room_in.wav` and `/audio/room_out.wav` return 200 with `Content-Type: audio/wav`, correct lengths (264664 / 207272 bytes) and byte-identical bodies. |
| Real LiveKit two-client sound test | **NOT RUN** | `LIVEKIT_URL`/`LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET` are empty in this environment, so no LiveKit room could be joined. The event-to-sound classification is unit-tested; the provider wiring (join cue, remote join/leave cues, local exit cue) is verified by review and build, not by a live two-browser audio test. |

## Friends, direct messages, notifications and attachments (2026-12-30)

### Implementation

- **Schema + migration** (`packages/database/src/schema.ts`, `migrations/0002_social_attachments.sql`): added `friendships` (canonical `pair_key`, pending/accepted/declined/cancelled), `conversations` (unique `dm_key`), `conversation_members` with read cursor, `conversation_messages` with `seq` and nonce idempotency, `attachments` stored as `bytea` with uploader/mime/sha256 and Hub-message or DM-message link, `user_presence`, and `notifications`. Migration `0002_social_attachments.sql` is in the Drizzle journal and was applied to the development database.
- **Server authorization** (`packages/core/src/services/conversation-access.ts`, `friendships.ts`, `friends.ts`, `dms.ts`, `attachments.ts`): every conversation read, message post/list, read receipt, socket subscription/send and attachment download checks conversation membership *and* that both members are still accepted friends. Unfriending revokes access immediately and hides the conversation from the inbox. Friend request actions verify requester/recipient ownership. Search excludes the viewer and returns viewer-scoped friendship status.
- **Attachments**: closed whitelist (PNG, JPEG, WebP, GIF, PDF, UTF-8 text/CSV, ZIP), magic-byte/content checks rejecting active content and mismatched MIME, 2 MB max, 4 per message, sanitized filenames, owner-only unlinked uploads, download only after room `message.read` or accepted-friend conversation authorization. Responses set `nosniff`, `Content-Disposition` (inline images / attachment files), CSP `default-src 'none'; sandbox`, `private, no-store`, same-origin resource policy. Attachments work in DM chat and every Hub text room (HTTP and socket).
- **HTTP API**: `GET /friends`, `POST /friends/requests`, `DELETE /friends/requests/:id`, `POST .../accept`, `POST .../decline`, `DELETE /friends/:friendId`; `GET/POST /conversations`, `GET /conversations/:id`, `GET/POST /conversations/:id/messages`, `POST /conversations/:id/read`; `GET /notifications`, `POST /notifications/read`; `GET /me/counts`; `POST /attachments`, `GET /attachments/:id`; Hub room message POST accepts `attachmentIds`. All use protected route wrapper, validation schemas and rate limits on friend-request, conversation-create, DM-message and upload operations.
- **Realtime gateway** (`apps/realtime/src/index.ts`): personal `user:<id>` rooms, `conversation:*` rooms, connection presence writes + 90s freshness window, `presence:changed` broadcast to accepted friends on connect/disconnect/heartbeat, conversation subscribe/unsubscribe/send/read commands with access checks and rate limits, outbox fan-out for `conversation:message:created`, `conversation:read:updated`, `notification:created` and `friends:updated`, and subscription revocation when friendship/access is lost. Hub `message:create` now accepts `attachmentIds`.
- **Web UI**:
  - `/friends` — search users by username/name, send/cancel/accept/decline requests, accepted friends with online/offline + last seen, Message and Remove actions; live `presence:changed` and `friends:updated`; empty/loading/error states.
  - `/messages` inbox and `/messages/[conversationId]` DM chat (`ConversationView`): realtime subscribe/send/read receipts with HTTP fallback, attachments using shared `useAttachmentDrafts`/`MessageAttachments` components, history pagination, friend online status, revoked/friend-only unavailable state.
  - `/notifications` — notification center with unread badge, per-item and mark-all read, links to Friends or the unlocked chat, live `notification:created`.
  - `AppShell` — Friends / Messages / Notifications rail icons and mobile links with live counts from `/me/counts`, realtime toasts for friend requests, acceptances and new DMs (suppressed for the open conversation). `FriendActionButton` wired into `/search` user results and `/u/[username]` profile (profile now resolves viewer friendship state).
  - `RoomView` Hub text chat updated for attachments (upload button, draft chips, pending attachment previews, error states).
- **Seed** (`packages/database/src/seed.ts`): idempotently seeds accepted friendship + private conversation between `alex-demo` and `mira-demo` and a pending request from `devon-demo` to `alex-demo` with its notification. Re-running prints no duplicate fixture logs.
- **No new environment variables** were introduced; `.env.example` is unchanged.

### Verification (social/attachments pass)

| Command / check | Result | Details |
| --- | --- | --- |
| `pnpm typecheck` | **PASSED** | 0 errors across contracts, permissions, database, core, realtime, web. |
| `pnpm lint` | **PASSED** | ESLint 0 errors/warnings. |
| `pnpm test` | **PASSED** | 8 test files, 50 tests passed; `tests/social-db.test.ts` (3 opt-in tests) skipped by default. New `tests/social-attachments.test.ts` covers pair keys, viewer statuses, attachment content validation, filename/ID normalization and contracts. |
| `ASTRIVO_DB_TESTS=1 pnpm test tests/social-db.test.ts` | **PASSED** | 3/3 tests against the development PostgreSQL, using temporary users/Hub removed in `afterAll`: DM gating + request/accept/notifications; attachment send/idempotency/authorized download/non-participant denial/size limit/revocation after unfriend; Hub room attachment + outsider denial. |
| `pnpm db:migrate` | **PASSED** | `0002_social_attachments.sql` applied earlier in this pass; rerun reports `up to date`. |
| `pnpm db:seed` | **PASSED** | Idempotent rerun: existing Hubs/friendship/conversation/request left intact, no duplicate fixtures. |
| Live HTTP smoke (Next dev `:3000` + realtime `:4001`) | **PASSED** | Unauthenticated friends/attachment → 401. Demo data: alex has mira friend (with conversation) and devon incoming; notifications unseen 1 (`friend_request`), counts returned; user search excludes self and returns `friendshipStatus`. DM: uploaded PNG 200, HTML upload 400, attachment-only DM 200 with filename, duplicate nonce returns same id (`duplicate: true`), authorized download 200 (`nosniff`, CSP sandbox, `private, no-store`, `Content-Disposition`), non-friend download → 404, non-member conversation → 404, non-friend start DM → 403, read receipt clears unread count. SSR `/friends`, `/messages`, `/notifications`, `/messages/:id`, `/u/mira-demo`, `/search?scope=users&q=mira` all 200. Smoke rows were deleted and seed state restored. |
| Live Socket.IO smoke | **PASSED** | Two connected accounts: friend received `presence:changed` online + Friends API reported online; `conversation:subscribe` ok; socket send with attachment succeeded, friend received `conversation:message:created`, duplicate nonce deduped; `conversation:read:update` produced read receipt event; outsider subscribe/send rejected `NOT_FOUND`; disconnect produced offline `presence:changed` and Friends API offline. Friend request flow with two other connected accounts: recipient received `notification:created` (`friend_request`) + `friends:updated` + updated counts; acceptance delivered `notification:created` (`friend_accepted`, matching `conversationId`), DM worked; unfriend sent `friends:updated`, revoked conversation access (403) and hid it from the inbox. Test rows cleaned up afterwards. |
| `pnpm build` | **NOT RUN (blocked)** | Pre-existing Next.js 16.4.3 advisory guard stops `next dev`/`next build` with exit 1 until retried/accepted; also reported by the CLI as a known vulnerability. This pass did not run a production build. |
| Browser UI / Playwright E2E | **NOT RUN** | Keyboard, drag-and-drop, responsive layout and visual focus states were verified by typecheck, lint, SSR and API/socket smoke, not by a real browser session in this pass. |

### Known limitations / notes

- Presence connection counting (`activeSockets`) and Socket.IO rooms use the in-process adapter; a multi-instance realtime deployment would need a shared adapter/presence lease (Redis) so counts and fan-out stay accurate across instances.
- Attachment uploads are buffered in memory up to the 2 MB limit with an early `Content-Length` guard; a chunked request without `Content-Length` is still bounded by the parsed `File.size` check, not streamed to disk.
- Re-friending after an unfriend reuses the same conversation row, so earlier DM history becomes visible again to both accepted friends.
- The Next.js 16.4.3 security advisory remains a pre-existing repository issue; upgrading Next.js was not part of this scope.
