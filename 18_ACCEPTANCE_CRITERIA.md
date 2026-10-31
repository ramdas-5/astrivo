# 18 — Release acceptance criteria and traceability

## P0 beta exit gate — all must pass
Use `[ ]` -> `[x]` only after observed verification. Each line must be accompanied by a test, screenshot, trace or manual evidence and environment.

### Identity and membership
- [ ] AC-001: New user can register/login via configured real auth flow; protected routes reject anonymous sessions.
- [ ] AC-002: User can create Hub and is owner in SQL with default roles seeded.
- [ ] AC-003: New account joins via one valid invitation; expired/revoked invitation is rejected.
- [ ] AC-004: User sees only Hubs/rooms for which they have visibility.
- [ ] AC-005: Hub owner can create, organize and delete permitted text/voice rooms.

### Messaging
- [ ] AC-006: Two separate signed-in browsers receive persisted room messages in real time.
- [ ] AC-007: Message remains after both clients reload.
- [ ] AC-008: Duplicate resend with same client nonce results in exactly one message row.
- [ ] AC-009: Offline/reconnecting client catches up to durable server history.
- [ ] AC-010: Send/edit/delete/reaction actions check correct ownership/permission.
- [ ] AC-011: Composer distinctly communicates pending, sent and failed states, preserving failed draft.
- [ ] AC-012: Input escaping prevents script execution and malicious links.

### Live media
- [ ] AC-013: Authorized member joins voice room; another member can hear microphone audio.
- [ ] AC-014: Mute/unmute and leave map to actual LiveKit track/session state.
- [ ] AC-015: Camera publishes and stops; UI matches observed track status.
- [ ] AC-016: Screen share publishes/stops and reacts to native browser stop event.
- [ ] AC-017: Media token endpoint denies unauthorized, banned and room-ineligible users.
- [ ] AC-018: Active participant loses access after ban/revocation with enforced media removal where supported.
- [ ] AC-019: Device permissions denied -> useful retry UI, no false success.

### Moderation and privacy
- [ ] AC-020: Role privilege escalation attempts fail server-side.
- [ ] AC-021: Cross-Hub ID guessing fails on HTTP, socket and media endpoints.
- [ ] AC-022: Core moderation action creates auditable log and takes effect promptly.
- [ ] AC-023: Invisibility settings prevent presence disclosure to unauthorized viewers.
- [ ] AC-024: Sensitive logs contain no password, tokens, private message body or attachment URL credentials.

### UX, accessibility and operations
- [ ] AC-025: Core workflows operate on desktop and narrow mobile viewport.
- [ ] AC-026: All core flows have visible focus and keyboard access.
- [ ] AC-027: Contrast checks meet WCAG 2.2 AA; text zoom/reflow and media control labels pass.
- [ ] AC-028: Empty/loading/denied/offline/error states have coherent UI and recovery.
- [ ] AC-029: Clean installation, migrations, dev services and seed complete using README.
- [ ] AC-030: Lint, typecheck, tests and production build run without undisclosed failures.
- [ ] AC-031: Backup restoration and basic operational monitoring have documented verification.

## Evidence table template
| AC | Implemented | Test or manual evidence | Result | Notes |
|---|---|---|---|---|
| AC-001 | no | `tests/e2e/auth.spec.ts` | not run | example only |

## Page/feature mapping
- Account: AC-001, 024, 025–028.
- Hub: AC-002–005, 020–023.
- Chat: AC-006–012.
- Voice/video: AC-013–019.
- Operations: AC-029–031.

## Rules
- **Must** not consider a static screenshot proof of backend feature completion.
- **Must** mark unavailable SDK/service credentials as blocked/not tested, never pass.
- **Must** block release when auth bypass, cross-Hub leak, message loss after acknowledged persistence or secret exposure remains unresolved.
- **Should** create machine-readable acceptance checklist alongside this document as the project grows.
