# 10 — HTTP API contract

## API conventions
Base path `/api/v1` (use adapter/rewrite if current repository uses `/api`). JSON unless uploading through signed object storage. All mutation endpoints must authenticate and authorize server-side, validate with Zod or equivalent, return structured errors, rate-limit appropriate operations, and use CSRF-safe session practices. Route IDs are opaque.

## Response shape
```json
{"data":{"id":"opaque-id","name":"Example"},"meta":{"requestId":"request-id"}}
```
Failure:
```json
{"error":{"code":"FORBIDDEN","message":"You don't have access to this room.","requestId":"request-id","details":null}}
```
Use correct HTTP status: 400 validation, 401 unauthenticated, 403 forbidden, 404 absent/hidden, 409 conflicting state, 413 upload too large, 422 semantics, 429 throttle, 500 unexpected. Do not leak SQL, stack traces, token values or internal infrastructure in client responses.

## Auth and account
| Method | Route | Contract |
|---|---|---|
| POST | `/auth/register` | Validate email, password and username; start verification |
| POST | `/auth/login` | Library-managed safe authentication/session |
| POST | `/auth/logout` | Revoke session |
| POST | `/auth/forgot-password` | Generic success response to prevent account enumeration |
| POST | `/auth/reset-password` | Validate one-time reset token |
| GET | `/me` | Current authorized account/profile |
| PATCH | `/me` | Update allowed profile fields |
| GET | `/me/sessions` | Active sessions without secret values |
| DELETE | `/me/sessions/:id` | Revoke device/session |
| POST | `/me/export` | Start scoped export workflow |
| POST | `/me/delete-request` | Guarded deletion flow |

When using Auth.js/managed auth, provider-specific auth routes may differ; **do not implement redundant password routes beside a provider that already owns their security lifecycle**. Keep behavioral contract, adapt actual paths and document it.

## Hub and member endpoints
| Method | Route | Permission |
|---|---|---|
| POST | `/hubs` | authenticated account |
| GET | `/hubs` | current memberships/discoverable only |
| GET | `/hubs/:hubId` | visibility/membership |
| PATCH | `/hubs/:hubId` | `hub.manage` |
| DELETE | `/hubs/:hubId` | owner + high-risk confirmation |
| GET | `/hubs/:hubId/members` | `hub.members.view` |
| POST | `/hubs/:hubId/invites` | `hub.invite` |
| GET | `/hubs/:hubId/invites` | `hub.invite`/admin |
| DELETE | `/hubs/:hubId/invites/:inviteId` | `hub.invite`/admin |
| POST | `/invites/:code/accept` | valid token + restrictions + auth |
| POST | `/hubs/:hubId/leave` | membership and ownership guard |
| POST | `/hubs/:hubId/members/:userId/kick` | `hub.members.manage` |
| POST | `/hubs/:hubId/members/:userId/ban` | `moderation.action` |
| POST | `/hubs/:hubId/roles` | `hub.roles.manage` |
| PATCH | `/hubs/:hubId/roles/:roleId` | `hub.roles.manage` without escalation |
| POST | `/hubs/:hubId/members/:userId/roles` | constrained role assignment |

## Room and text endpoints
| Method | Route | Permission |
|---|---|---|
| GET | `/hubs/:hubId/rooms` | member/room visibility |
| POST | `/hubs/:hubId/rooms` | `room.create` |
| PATCH | `/rooms/:roomId` | `room.manage` |
| DELETE | `/rooms/:roomId` | `room.delete` |
| GET | `/rooms/:roomId/messages?before=<cursor>&limit=50` | `message.read` |
| POST | `/rooms/:roomId/messages` | `message.send` (fallback for socket) |
| PATCH | `/messages/:messageId` | owner edit or `message.manage` policy |
| DELETE | `/messages/:messageId` | owner delete or `message.manage` |
| POST | `/messages/:messageId/reactions` | `message.react` |
| DELETE | `/messages/:messageId/reactions/:key` | own reaction removal |
| POST | `/rooms/:roomId/read` | Update last-read cursor |

Example message create request:
```json
{"clientNonce":"client-generated-uuid","body":"Hello, Astrivo!","replyToId":null}
```
Example response (persistence acknowledged):
```json
{"data":{"id":"message-uuid","roomId":"room-uuid","authorId":"user-uuid","clientNonce":"client-generated-uuid","body":"Hello, Astrivo!","createdAt":"2026-10-31T10:30:00Z","editedAt":null}}
```
Repeated request with same `(roomId, authorId, clientNonce)` must return the same logical message, not insert another one.

## Voice/media and files
| Method | Route | Permission |
|---|---|---|
| POST | `/media/token` | `voice.connect`, grant only allowed publish actions |
| POST | `/media/disconnect` | End own session or authorized moderation |
| POST | `/uploads/presign` | allowed file type/size + `message.attach` |
| POST | `/uploads/complete` | validate ownership/key/scan lifecycle |
| GET | `/attachments/:id/access` | authorized signed read URL |

Media token request example:
```json
{"roomId":"voice-room-uuid","publishMicrophone":true,"publishCamera":false,"publishScreen":false}
```
Permission changes and moderation must be checked at token issuance; media service removal must be applied to already connected banned members where possible. Publishing permission should be negotiated with app policy and media grants.

## Moderation, notifications and search
- `POST /reports` — authenticated report, sensitive target metadata minimized.
- `GET /hubs/:hubId/reports` — scoped moderator view.
- `POST /reports/:id/resolve` — authorized audit-recorded decision.
- `GET /notifications`, `POST /notifications/read` — own records only.
- `GET /search?q=...&scope=...` — scoped to accessible resources, avoid cross-Hub leaks.
- `GET /health/live` and `/health/ready` — safe operational output, no secrets.

## Pagination and time
Use opaque encoded cursors for message history and activity lists. Stable ordering `(created_at,id)`. Clamp `limit` to 1–100 (default 50), not unbounded. Use UTC ISO 8601 timestamps. Filter and search must still enforce authorization.

## API QA gates
- [ ] Unauthorized access tested for every protected route and cross-Hub IDs.
- [ ] Validation errors contain field-specific help without sensitive details.
- [ ] Empty lists return `data: []`, not 500.
- [ ] Retry/idempotency tests pass for message writes and invite acceptance.
- [ ] Destructive endpoints require correct role and transactional constraints.
- [ ] Media tokens never give more privileges than active grants.
