# 16 — Automated testing and quality gates

## Test strategy
Test risky behaviors at service, HTTP, WebSocket, browser and media layers. Snapshot-only tests are not enough. Use isolated test database and Redis, deterministic fixtures, and real service contracts for E2E where feasible.

## Test stack
- Unit: Vitest (validators, role policy, UI utility functions).
- Integration: API/service tests with real PostgreSQL test DB; Socket.IO client test harness where practical.
- E2E: Playwright desktop/mobile viewports and multi-user browser contexts.
- Accessibility: axe-core + keyboard and screen-reader manual verification for major flows.
- Load: k6 or equivalent for HTTP/WebSocket; targeted LiveKit simulation or manual media testing.
- Security: dependency scan, secret scan and authorization negative suite.

## Critical test matrix
| ID | Setup | Expected |
|---|---|---|
| AUTH-01 | Register / verify / login | Account created, verified session protected |
| AUTH-02 | Expired reset token | Reject, do not reveal account enumeration |
| HUB-01 | Create Hub | Owner and default roles created transactionally |
| HUB-02 | Accept expired invite | Rejected without membership |
| HUB-03 | Two concurrent acceptances at max usage | Usage cap enforced atomically |
| ACL-01 | Guess private room ID | API/socket/media all deny |
| ACL-02 | Moderator tries owner role escalation | Denied |
| CHAT-01 | Two browser sessions in same room | One persisted message delivered and reloads |
| CHAT-02 | Retry same client nonce | One database message only |
| CHAT-03 | Socket fails after DB commit | Retry returns same message ID |
| CHAT-04 | Reconnect after offline gap | Catches up on missed messages |
| CHAT-05 | Long / unsafe HTML payload | Safe rendering, validation |
| MEDIA-01 | Two users join voice | Actual audio connection, not just UI state |
| MEDIA-02 | Camera on/off | Published track follows toggle |
| MEDIA-03 | Screen share end | Browser stop event reflected correctly |
| MEDIA-04 | Ban participant during session | Access invalidated and participant removed |
| MEDIA-05 | Denied microphone permission | Recoverable explanation, no fake connect |
| FILE-01 | Private attachment request by outsider | Denied |
| A11Y-01 | Tab through workspace and modal | Visible focus, logical order, no trap |
| A11Y-02 | 320px width / 200% zoom | Essential actions reachable |
| A11Y-03 | Color pairing audit | AA contrast threshold passes |
| OPS-01 | Fresh migrate + seed | Successful deterministic state |
| OPS-02 | Restore from backup fixture | Restore verified |

## Browser E2E flows
1. Create two accounts in separate browser contexts; creator makes Hub and invites member; member joins.
2. Create text room, send/edit/delete/react; refresh each side; verify correct persistent state.
3. Disconnect/reconnect one participant; send messages during gap and check catch-up.
4. Try unauthorized private room via route + API + socket subscription.
5. Join voice with two users; publish camera and screen; check media controls reflect actual SDK state.
6. Change member role then attempt formerly permitted action; check rejection.
7. Mobile navigation, route drawers and persistent voice dock.

## Performance / reliability test conditions
Record environment, hardware/region, realistic room sizes, latency and media settings; do not publish latency claims without measurements. Suggested planning targets: text event delivery p95 <500ms for connected users under controlled conditions; ordinary API p95 <300ms for indexed operations. Actual thresholds must be calibrated by measured baseline, not arbitrary assertion. Load test socket connections separately from SFU subscribers and database writes.

## CI gates
`format:check` -> `lint` -> `typecheck` -> `unit` -> `integration` -> `build` -> staged E2E/security checks. Never merge a broken build silently. Test migrations from a fresh DB and an upgrade path for existing deployments.

## Accessibility gates
- **Must** test WCAG 2.2 AA with automated and human methods.
- **Must** validate all main inputs/buttons have programmatic labels.
- **Must** test keyboard-only sign-in, navigation, chat, modal, member moderation, media controls.
- **Must** test 320px reflow and 200% text zoom.
- **Must** test 4.5:1 normal text and 3:1 large text/non-text UI contrasts.
- **Must** ensure screen reader can identify sender, timestamp and status without relying only on visual layout.
- **Must** verify focus returns after modal closes and no focus gets obscured by sticky composer/dock.

## Report format
Every verification report must list actual command, environment, result, failing test names and known limitations. If real media credentials or devices are unavailable, mark media E2E as **not verified**, not passed; still test grant issuance and rejection with mocks/unit tests.
