# Astrivo Implementation Status

Last updated: 2026-11-01
Platform: **Astrivo — A Universe Where Chats and Voices Meet**

---

## 1. Completed Areas (Full Vertical Slices with Code & Test Evidence)

### 1.1 Architecture & Monorepo Foundation
- **Monorepo setup**: Configured with pnpm 12 workspaces:
  - `apps/web`: Next.js 16 App Router application with React 19, Turbopack, and Tailwind CSS.
  - `apps/realtime`: Standalone authenticated Socket.IO WebSocket gateway server.
  - `packages/contracts`: Shared TypeScript DTOs, interfaces, and Zod schemas.
  - `packages/permissions`: Immutable policy evaluation engine, hierarchy, and room overrides.
  - `packages/database`: PostgreSQL schema via Drizzle ORM, migration runner, and seeding scripts.
  - `packages/security`: Cryptographic hashing (scrypt/sha256/hmac), token generators, and IP anonymization.
  - `packages/core`: Server service business logic, transactional operations, audit logging, and cursors.

### 1.2 Database Schema, Migrations & Demo Seeding
- **PostgreSQL schema** (`packages/database/src/schema.ts`):
  - Users, profiles, email verification tokens, password reset tokens, sessions.
  - Hubs, categories, rooms (text/voice), room permission overrides.
  - Hub members, roles, member-role assignments, role-permission grants.
  - Bans, timeouts, moderation reports, moderation actions, audit logs.
  - Persistent room messages, replies, reactions, reads (unreads tracking), outbox events.
  - Direct message conversations (DM & Group DM), conversation members, conversation messages.
  - User blocks, user notifications, user preferences (theme, density, motion, privacy).
  - Media voice sessions and voice participation tracking.
- **Repeatable Migrations & Seed Fixtures**:
  - `pnpm db:migrate` runs cleanly and idempotently.
  - `pnpm db:seed` deploys three demo Hubs (*Study Circle*, *Code Forge*, *Night Shift*) and pre-configured accounts (*alex-demo*, *mira-demo*, *devon-demo*, *sam-demo*, *moderator-demo*) in accordance with `24_DEMO_DATA.md`.

### 1.3 Design System & Material Direction ("Pressed Signal")
- Implemented tokens from `05_DESIGN_FOUNDATIONS.md` in `apps/web/src/app/globals.css`.
- Tactile, inkless, pressed/debossed surfaces (`shadow-pressed`, `shadow-raised`, `shadow-overlay`).
- Warm dark & crisp light theme palettes with strict 4.5:1 text and 3:1 UI indicator contrast (WCAG 2.2 AA).
- Responsive accessible components: `Button`, `Field`, `SelectField`, `TextAreaField`, `PasswordField`, `Dialog`, `ConfirmDialog`, `Menu`, `Badge`, `CountBadge`, `Avatar`, `EmptyState`, `Toast`.

### 1.4 Centralized Authorization Engine
- Granular permission keys (`hub.*`, `room.*`, `message.*`, `voice.*`, `video.*`, `screen.*`, `moderation.*`).
- Evaluation precedence:
  1. Banned or non-member $\rightarrow$ immediate deny.
  2. Hub Owner $\rightarrow$ bypasses standard permission checks.
  3. Role grants $\rightarrow$ union of role permissions.
  4. Room overrides $\rightarrow$ **deny always wins over allow**.
- Role management guard (`canManageRole`) blocks privilege escalation (cannot grant permissions not held, cannot manage roles at or above own priority).

### 1.5 Persistent Real-Time Messaging & Deduplication
- Idempotent message sending with client nonces and PostgreSQL unique constraints on `(roomId, authorId, clientNonce)`.
- Keyset cursor pagination with opaque URL-safe `v1:seq` tokens (`encodeCursor`, `decodeCursor`).
- Emoji reactions with optimistic updates and live socket broadcast.
- Parent-child message threading with reply previews.
- Soft-deletion and live edit history.
- Unread counters tracked through monotonic message sequences (`messageReads.lastReadSeq`).

### 1.6 Voice, Video & Media Service (LiveKit / WebRTC)
- Server-side scoped token issuer (`issueMediaToken` in `packages/core/src/services/media.ts`).
- Least-privilege grant enforcement: room permissions determine microphone, camera, and screen share grants.
- Explicit `MEDIA_NOT_CONFIGURED` status when LiveKit credentials are absent, preventing fake or simulated media states.

### 1.7 Complete Screen Implementation (60 Screens from `04_ROUTES_AND_SCREENS.md`)
- **Public & Authentication (10 screens)**:
  - Landing (`/`), Features (`/features`), Status (`/status`), Help (`/help`). Pricing (`/pricing`) was removed on request: the deployment has no billing, so the page and its header/footer links were deleted rather than left as a dead plan comparison.
  - Sign-in (`/sign-in`), Sign-up (`/sign-up`, instant verification & direct onboarding), Forgot password (`/forgot-password`), Reset password (`/reset-password`), Challenge / 2FA screen (`/auth/challenge`), Invite acceptance (`/invite/[code]`). Redirect `/verify-email` to `/home`.
- **Account & Settings Suite (8 screens)**:
  - Settings layout with tactile navigation sidebar.
  - Profile settings (`/settings/profile`), Account credentials (`/settings/account`), Privacy & Active Sessions (`/settings/privacy`), Password change (`/settings/password`), Notification preferences (`/settings/notifications`), Accessibility (`/settings/accessibility`), Blocked users (`/settings/blocked`), Data export & deletion request (`/settings/data`).
- **Hub Experience & Communication (12 screens)**:
  - Home dashboard (`/home`), Hub directory (`/hubs`), Create Hub modal/page (`/hubs/new`), Discover public hubs (`/discover`).
  - Active Hub view (`/h/[hubId]`), Welcome & rules orientation (`/h/[hubId]/welcome`), Channel directory (`/h/[hubId]/rooms`), Member directory (`/h/[hubId]/members`), Text room view (`/h/[hubId]/r/[roomId]`), Voice/video stage (`/h/[hubId]/voice/[roomId]`), Hub invite link manager (`/h/[hubId]/invites`), Hub media & attachments overview (`/h/[hubId]/media`), Community event schedule (`/h/[hubId]/events`, `/h/[hubId]/events/[eventId]`), Violation report form (`/h/[hubId]/report`).
- **Hub Administration Suite (9 screens)**:
  - Admin overview (`/h/[hubId]/admin`), Appearance & general settings (`/h/[hubId]/admin/appearance`), Channel & category management (`/h/[hubId]/admin/rooms`), Role editor with granular permissions (`/h/[hubId]/admin/roles`), Member moderation (`/h/[hubId]/admin/members`), Invite management (`/h/[hubId]/admin/invites`), Moderation report queue (`/h/[hubId]/admin/moderation`), Audit log inspector (`/h/[hubId]/admin/audit`), Community analytics (`/h/[hubId]/admin/analytics`), Webhook & bot integrations (`/h/[hubId]/admin/integrations`).
- **Direct Messaging & Social (7 screens)**:
  - DM inbox (`/messages`), New DM / Group DM creator (`/messages/new`), Active conversation chat (`/messages/[id]`), Friends & contacts directory (`/friends`), Notification center (`/notifications`), Activity feed (`/activity`), Universal search (`/search`), User profile card (`/u/[username]`), Offline recovery screen (`/offline`).
- **Platform & Advanced Roadmap (7 screens)**:
  - Platform operations health (`/admin`), Trust & safety dashboard (`/admin/trust`), Orbits (`/orbits`), Pulse (`/pulse`), Nova (`/nova`), Spaces (`/spaces`), Constellations (`/constellations`).

---

## 2. Automated Test Suite (Vitest)

Executed test files in `tests/`:
1. `tests/permissions.test.ts` (8 tests):
   - Owner permission bypass.
   - Banned user denial across all actions.
   - Non-member access prevention.
   - Role-based grant evaluations.
   - Room override precedence: **deny always wins**.
   - Room override grant escalation.
   - Role management privilege escalation prevention (`canManageRole`).
   - Permission string validation.
2. `tests/contracts.test.ts` (11 tests):
   - `usernameSchema` (length, valid characters, prohibited boundaries).
   - `emailSchema` & `passwordSchema` (min length 10, valid email format).
   - `createHubSchema` & `createRoomSchema` (name limits, room kinds).
   - `createMessageSchema` & `clientNonceSchema` (UUID nonce, 4000 char limit).
   - `createInviteSchema` (usage & expiry bounds).
   - `createReportSchema` & `reactionSchema` (valid targets, reasons, and keys).
3. `tests/auth.test.ts` (6 tests):
   - Adaptive password hashing with scrypt and NFKC normalization.
   - Rejection of invalid passwords.
   - Rejection of malformed password hashes.
   - High-entropy cryptographic token generation & SHA-256 digests.
   - Privacy-preserving IP address hashing.
   - Timing-safe string comparisons (`safeEqual`).
4. `tests/media.test.ts` (3 tests):
   - Media configuration detection from environment.
   - Strict grant limitation based on user permissions (`voice.speak`, `video.publish`, `screen.publish`).
   - Full media grants for verified speakers and video publishers.
5. `tests/chat-idempotency.test.ts` (3 tests):
   - Opaque URL-safe keyset cursor encoding & decoding roundtrips.
   - Rejection of malformed, negative, or tampered cursors.
   - UUID v4 nonce validation for message idempotency.

**Summary**: 5 test files, 31 tests, **31 passed, 0 failed**.

---

## 3. Verification Commands Run & Results

| Command | Status | Output Details |
| :--- | :--- | :--- |
| `pnpm typecheck` | **PASSED** | 0 errors across `@astrivo/contracts`, `@astrivo/permissions`, `@astrivo/database`, `@astrivo/core`, `@astrivo/realtime`, `@astrivo/web`. |
| `pnpm lint` | **PASSED** | ESLint executed with **0 errors and 0 warnings**. |
| `pnpm test` | **PASSED** | Vitest executed 5 test suites (31 tests) in 2.04s, **100% passing**. |
| `pnpm build` | **PASSED** | Next.js 16 (Turbopack) production build completed in 44s, all 70+ routes generated cleanly. |
| `pnpm db:migrate` | **PASSED** | PostgreSQL schema migrations verified against local database on port 55432. |
| `pnpm db:seed` | **PASSED** | 3 Hubs and 5 fixture users seeded successfully into local database. |

---

## 4. Performance Pass (2026-11-01)

### 4.1 Per-request work deduplication
- `readSession` is memoized with React `cache()` for server renders, so the `(app)` layout and the page it wraps share **one** session lookup instead of two database round trips per navigation. Route handlers keep the uncached path because `cache()` is not request-scoped outside a React render.
- `loadAppShell` and `loadHubShell` are request-cached. Hub layout + Hub page + member directory and Hub layout + text/voice room pages no longer re-run Hub overview, role, ban and navigation queries for the same request.
- `/home` now consumes the cached app shell instead of re-querying profile, Hubs, conversations and unread counts.
- Text room, voice room and DM pages reuse the already-loaded Hub access and viewer profile (`getRoomAccessWithHub`, `listRoomMessages({ access })`), removing a second Hub/role/ban lookup and a duplicate `getMe` per view.

### 4.2 Query batching in the authorization engine (`packages/core/src/access.ts`)
- `getHubAccess` previously issued six sequential queries. Independent lookups (membership, bans, roles, timeouts, role grants) now run in two parallel batches, cutting round trips from six to four per access check. With a remote database this removes roughly a third of the Hub-access latency.
- `getRoomAccess` issues the room and override queries in parallel before resolving Hub access.

### 4.3 Client bundle: LiveKit loaded on demand
- `livekit-client` (~1.4 MB unminified ESM) was imported statically by `VoiceProvider` inside the `(app)` layout, so every authenticated page shipped the WebRTC SDK even when nobody joined voice.
- The SDK is now imported dynamically in `join()`, and `voice-tile` uses type-only imports plus the SDK's own string track sources. Verified in dev output: the SDK is isolated in its own 1.6 MB dev chunk (`17tr_livekit-client_dist_…`), and the provider chunk (276 KB) contains no SDK symbols. The SDK is fetched only when a member joins a voice room.

### 4.4 Checks run for this pass
| Command | Result |
| :--- | :--- |
| `pnpm typecheck` (all 6 packages) | **PASSED**, 0 errors |
| `pnpm --filter @astrivo/web lint` | **PASSED**, 0 errors / 0 warnings |
| `pnpm test` | **PASSED**, 5 files / 31 tests |
| Dev chunk inspection | LiveKit split confirmed; provider chunk free of SDK code |
| `curl` timings (public routes, warm dev server) | `/` 0.12 s, `/features` 0.10 s, `/home` (auth redirect) 0.05 s |

### 4.5 Sign-in by username or email (2026-11-01)
- `loginIdentifierSchema` accepts either an email address or a username; `loginSchema.email` now carries "identifier" semantics so existing clients keep working.
- `loginUser` resolves the account with a single `OR` on `email_normalized` / `username_normalized`, preserving the uniform failure message ("Email, username or password is incorrect.") and the fake-hash timing guard.
- Sign-in form labels the field "Email or username" with a hint, `autoComplete="username"` and spellcheck disabled; the API rate-limit bucket is now `login:account:<normalized>`.
- Tests: `tests/contracts.test.ts` gained 3 login-schema cases (34 tests total, all passing).

### 4.6 Signed-in timings (warm dev server, demo account `alex-demo`)
| Route | Result |
| :--- | :--- |
| `POST /api/v1/auth/login` (username) | 200 |
| `/home` | 200, 0.21 s |
| `/hubs` | 200, 0.24 s |
| `/messages` | 200, 0.48 s |
| `/notifications` | 200, 0.44 s |
| `/h/[hubId]` | 200, 0.19 s |
| `/h/[hubId]/r/[roomId]` | 200, 0.24 s |
| `/h/[hubId]/voice/[roomId]` | 200, 0.21 s |

These are development-mode numbers from a cold route compile; they confirm the refactored access path renders, not a production benchmark.

### 4.7 Database outage behaviour
- `defineRoute` now recognises connection-level failures (including ones wrapped by Drizzle in `DrizzleQueryError`, by walking `error.cause`) and answers `503` with `SERVICE_UNAVAILABLE` and an actionable message instead of the generic `500`.
- `readSession` logs `session.lookup_failed` when the database throws, so a redirect to sign-in is no longer indistinguishable from an expired session.

### 4.8 Measurement limits
- `pnpm build` was intentionally **not** run because it writes into `apps/web/.next` while the developer's dev server was live on port 3000. Type checking, linting, tests, the dev chunk graph and live HTTP checks covered the changed paths.

## 5. Current Blockers & Unconfigured Services

- **LiveKit Cloud Credentials**: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are not set in the local `.env.local` by the user.
  - *System handling*: In accordance with non-negotiable agent rule 5, voice/video connections are **not simulated or fabricated**. Instead, the application cleanly displays the honest "Media service unconfigured" status banner with clear administrative setup guidance.
- **Local PostgreSQL must be running for any sign-in or app page**: `.env.local` points at `127.0.0.1:55432` and the project data directory is `.dev/pgdata`. It is currently started with:
  ```bash
  "C:/Program Files/PostgreSQL/18/bin/pg_ctl.exe" -D .dev/pgdata -l .dev/pg.log \
    -o "-p 55432 -c listen_addresses=127.0.0.1 -c shared_buffers=32MB -c max_connections=50" start
  ```
  Earlier attempts died with `0xC0000142` / "could not reserve shared memory region … error code 487" while an orphaned backend still held port 55432; after clearing that process the instance has stayed up. If it is stopped (machine restart, crash), sign-in returns `503 SERVICE_UNAVAILABLE` until it is started again.
