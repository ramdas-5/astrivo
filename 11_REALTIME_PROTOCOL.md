# 11 — Realtime event protocol and delivery reliability

## Transport
Use Socket.IO over authenticated WSS as the preferred initial gateway (or a documented compatible WebSocket implementation). Persistent gateway must run on infrastructure that supports long-lived sockets. Never use Redis Pub/Sub as the message database.

## Connection lifecycle
1. Client obtains safe authenticated session, then opens socket using a secure handshake.
2. Gateway checks session validity, allowed origin and rate limits.
3. Client subscribes to authorized room(s); gateway verifies Hub membership, `room.view`, `message.read`, restrictions and role policy.
4. Gateway sends connection/session info; client loads last history cursor via HTTP and merges events idempotently.
5. Heartbeats update ephemeral Redis presence only where permitted by privacy settings.
6. On disconnect, client shows reconnect state; on reconnect, it reauthorizes and fetches missed history.

## Event envelope
```json
{"v":1,"event":"message:create","requestId":"uuid","occurredAt":"2026-10-31T10:30:00Z","payload":{"roomId":"id","clientNonce":"uuid","body":"Hello"}}
```
Server acknowledgment:
```json
{"requestId":"uuid","ok":true,"data":{"messageId":"id","serverCursor":"opaque"}}
```
Failure acknowledgment:
```json
{"requestId":"uuid","ok":false,"error":{"code":"FORBIDDEN","message":"You cannot send messages in this room."}}
```
Events must be validated with a shared runtime schema. Unknown versions and oversized payloads must receive clean errors and no side effects.

## Client-to-server commands
| Event | Payload | Authorization | Ack |
|---|---|---|---|
| `room:subscribe` | `roomId` | read/view | subscribed or forbidden |
| `room:unsubscribe` | `roomId` | prior subscription | unsubscribe |
| `message:create` | `roomId`, `clientNonce`, `body`, `replyToId?` | send | persisted record |
| `message:edit` | `messageId`, `body` | own/edit policy | updated record |
| `message:delete` | `messageId` | own/delete policy | tombstone |
| `reaction:set` | `messageId`, `key`, `enabled` | react | resulting reaction |
| `typing:set` | `roomId`, `active` | send/read | accepted |
| `presence:set` | `state` | own session | accepted |
| `read:update` | `roomId`, `messageCursor` | read/view | applied |

## Server-to-client notifications
- `message:created`, `message:updated`, `message:deleted`.
- `reaction:changed`, `typing:changed`, `read:updated`.
- `room:updated`, `member:updated`, `permission:invalidated`.
- `presence:changed` (privacy-respecting), `notification:created`.
- `realtime:warning` for degraded service and `subscription:revoked` for lost access.

## Message delivery semantics
- Persist first; acknowledge only after successful DB transaction.
- Enforce uniqueness on `(room_id, author_id, client_nonce)`; client retries return same persisted message ID.
- Use transaction-backed outbox or equivalent for reliable post-commit broadcast when gateway/Redis fail.
- Order by authoritative server cursor (e.g., timestamp + ID) and dedupe by server ID.
- Do not promise exactly-once transport delivery; implement idempotent database effects.
- If sender loses connection after database commit but before ack, retry is safe and history reconciles.
- Client must never display `Sent` on merely placing the message into an optimistic local queue.

## Presence and typing
- Presence is ephemeral with TTL and server heartbeat; multiple devices require aggregate presence semantics.
- Invisible means others must not see online/activity; backend authorization still operates normally.
- Typing indicators expire automatically (e.g., short 5-second TTL) and are not stored as history.
- Typing events must be throttled and visible only to authorized recipients.
- Use minimal data in Pub/Sub payloads; a permission change must invalidate active room subscriptions.

## Room transitions
Switching text rooms must unsubscribe from unneeded high-volume events, preserve draft where possible, fetch an initial history page, update unread cursors accurately, and keep a separate connected voice room alive unless the user explicitly leaves.

## Robustness tests
1. Two users receive one persisted message after send.
2. Retry with same client nonce creates no duplicate.
3. Socket disconnect after commit then retry returns same server ID.
4. Cross-Hub subscription returns forbidden and emits no content.
5. Kicked/banned member loses subscription and cannot re-subscribe.
6. Edit/delete/reaction events reflect persisted truth after refresh.
7. Reconnect recovers messages missed while offline.
8. 1000 rapid typing updates do not create 1000 durable records.
9. Long message and invalid schema are rejected safely.
10. Invisible user does not leak presence through room roster/events.
