# 02 — Functional scope and prioritization

## Priority definitions
- **P0 / Launch beta:** required for the app's central promise and acceptance tests.
- **P1 / First mature release:** important shortly after a sound beta.
- **P2 / Future:** optional differentiation; must not block P0.

## Feature matrix

| Domain | P0 — launch | P1 — expansion | P2 — future |
|---|---|---|---|
| Identity | email sign-in, verification, reset, session management, profile | OAuth, passkeys, MFA, device review | badges, advanced appearance |
| Hub | create, join by invite, leave, owner, member listing | discovery, templates, onboarding, Hub analytics | verified networks and Orbits |
| Rooms | categorized text/voice rooms, create/edit/delete permissioned | announcement, forum, private rooms, sorting | event/stage/workshop rooms |
| Text chat | persistent messages, history, send/edit/delete, reply, reactions, typing, unread | threads, pins, uploads, mentions, search, DM groups | translations, scheduling, AI summaries |
| Voice | join/leave, mute, participant list, device selection | push-to-talk, speaker controls, connection diagnostics | spatial audio, stage rooms |
| Video | camera on/off, grid, active speaker, screen share | multiple shares, presentation view, adaptive layouts | streaming/recording with consent |
| Membership | roles, baseline permissions, owner/moderator, bans | granular overrides, audit UI, approvals | automated role workflows |
| Notifications | in-app mention and message alerts | push/email preferences, digest, event reminders | smart summaries |
| Security | server-side ACL, validation, rate limits, secure tokens, audit | stronger controls, automated abuse signals | optional audited E2EE |
| Usability | responsive layout, empty/loading/error, keyboard access | custom themes, hotkeys, accessibility preferences | workspace personalization |
| Operations | tests, monitoring, backups, local stack, staging config | scale load tests, advanced SLOs | multi-region refinements |

## Detailed P0 behavioral requirements
1. **Account:** A new user must be able to sign up, verify identity via configured workflow, log in, recover account, change basic profile and log out; no production fake sign-ins.
2. **Hub:** A creator must automatically become owner; invites must have expiration/revocation and scoped validity; private Hubs must not be discoverable without appropriate rights.
3. **Room:** Authorized owner/admin must create text/voice rooms; room names must be validated and unique only where explicitly required by policy.
4. **Chat:** Messages must persist before success, appear with stable IDs, support keyset pagination and server-authorized edits/deletes; retries must not duplicate stored messages.
5. **Voice:** Joining must require active membership and connect permission; mute and leave must be reliable; audio device failures must be explained.
6. **Video:** Publishing camera/screen tracks must require both frontend consent and matching authorization grants; stopping must immediately stop the track.
7. **Roles:** Owners must manage Hub roles safely; no user may grant a permission higher than their own authority; owner transfer requires guarded flow.
8. **Moderation:** Reporting, muting/timeouts/bans and removal must revoke affected access appropriately; actions must be auditable.
9. **UI:** Every route must work with deep links and responsive layouts; interactive controls must define all states per component standards.
10. **Operations:** Developer must run documented local dependencies without production credentials; tests must demonstrate core flows.

## Scope boundaries
- Rich chat should begin with plain text + safe formatting, not arbitrary HTML.
- Uploads require private object storage, authorization and limits; if unavailable in an environment, show a disabled feature with explanation, not fake attachment success.
- Notifications are best-effort delivery with durable in-app records for relevant types; push requires explicit browser permission.
- An offline draft is not a delivered message. Offline sync of changes beyond drafts is P1+.
- Voice room membership in SQL is a persistent authorization concept; active participation is ephemeral and recorded selectively.

## Dependencies and feature flags
`FEATURE_DISCOVERY`, `FEATURE_DM`, `FEATURE_UPLOADS`, `FEATURE_PUSH`, `FEATURE_AI`, `FEATURE_ORBITS`, `FEATURE_SPACES`, `FEATURE_PAID_PLANS`. Disabled features must not leave clickable dead ends. Exposing UI must never authorize backend access.
