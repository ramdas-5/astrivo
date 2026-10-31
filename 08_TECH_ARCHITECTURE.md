# 08 — System architecture and technology choices

## Goals
Build a dependable modular system: **Next.js App Router** web app + TypeScript application APIs + dedicated authenticated **Socket.IO/WebSocket** gateway + **PostgreSQL/Drizzle** + **Redis** + **LiveKit/WebRTC** + private object storage + background workers.

## Architecture diagram
```mermaid
flowchart LR
  Browser["Next.js browser client"] -->|HTTPS| API["App API / service layer"]
  Browser <-->|WSS| Gateway["Realtime gateway"]
  Browser <-->|WebRTC| Media["LiveKit SFU"]
  API --> Auth["Session & authorization"]
  API --> DB[("PostgreSQL")]
  API --> Store["Object storage"]
  API --> Jobs["Job queue / workers"]
  API --> Tokens["Media token issuer"]
  Tokens --> Media
  Gateway --> DB
  Gateway <--> Redis[("Redis")]
  Gateway --> Auth
  Jobs --> Redis
  Jobs --> DB
```

## Service responsibilities
### Web (`apps/web`)
- Next.js App Router for public routes, auth pages, workspace and settings.
- Server-side data fetch and authorization for initial render; Client Components for chat/media interactions.
- Route Handlers for REST-like API or thin proxy to an application service.
- Client state: Zustand only for ephemeral UI and media controls, TanStack Query for server synchronization when appropriate.

### Realtime gateway (`apps/realtime`)
- Persistent socket server; authenticates cookies or short-lived socket credentials during handshake.
- Handles room subscriptions after permission validation, message commands, typing and presence.
- Uses PostgreSQL for durable message writes; uses Redis for coordination across instances.
- Removes subscriptions on permission/membership changes and socket disconnect.

### Database (`packages/database`)
- PostgreSQL is system of record for users, membership, rooms, messages, permissions, invites and audit events.
- Drizzle schema and migrations versioned in repository; direct database access only from trusted server-side packages.
- Message creation and dispatch must survive worker/gateway failures using transaction/outbox pattern or equivalent reliable persistence.

### Media (`LiveKit`)
- SFU provides published audio/video/screen tracks; client connects using server-issued short-lived access token.
- Backend must verify Hub/room membership and granular permissions before token issue.
- When membership is revoked, terminate/revoke live participation using server APIs where available, not only by refusing next token.
- Never proxy media through ordinary HTTP chat endpoints.

### Redis / workers
- Redis for cache, ephemeral presence, throttling, Pub/Sub and jobs; it must not be relied upon as authoritative message history.
- Workers process email, notification fan-out, file scanning and scheduled work; must support retry/idempotency and dead-letter strategy.

### Storage
- Private S3-compatible bucket for avatars and attachments, signed scoped access; metadata and ownership in PostgreSQL.
- No public read links to arbitrary private attachments, no trusting client-uploaded MIME.

## Transport distinction
- **HTTPS:** account, settings, history, Hub/room management, upload negotiation and token issuance.
- **WSS:** chat commands, ephemeral typing, presence, reaction broadcasts, room/member changes.
- **WebRTC:** real-time media tracks and their quality adaptation through LiveKit.

## Reliability requirements
- Idempotent message IDs; server timestamps and sequence/cursor ordering; replay missed events on reconnect using durable history.
- Presence TTLs and heartbeat; publish only allowed presence information and preserve Invisible privacy.
- Do not claim exactly-once network delivery; achieve effectively-once database effects via unique idempotency keys.
- Use structured logging with trace IDs; avoid logging message bodies, credentials, live tokens or upload bytes.
- Use controlled retry/backoff and circuit breaker behavior for temporary third-party failure.

## Trust boundaries
Browser is untrusted. HTTP/API/gateway/media-token issuer are enforcement points. Redis events and worker jobs must be validated by trusted producer origin and business rules. The browser may be stale about permissions or online users.

## Scalability stages
1. Local and private beta: one web deployment, one realtime gateway, managed Postgres/Redis and LiveKit Cloud or isolated local media.
2. Growing beta: multiple gateway instances, shared message fan-out, better monitoring, database performance review.
3. Scale: separate worker capacity, regional media strategy, shard/partition high-volume tables only when metrics justify it.

## Non-goals / anti-patterns
- No custom SFU in initial development.
- No WebSocket chat state stored only in Redis.
- No persistent websocket server in an ephemeral/serverless request handler unless hosting officially supports it.
- No client permission checks as sole access control.
- No hard requirement for AI API keys to use normal messaging or media.

## Documentation and verification
Confirm package APIs in official docs at implementation time, pin versions and record deviations in `19_ASSUMPTIONS_DECISIONS_RISKS.md`.
- https://nextjs.org/docs/app
- https://docs.livekit.io/intro/basics/connect/
- https://socket.io/docs/v4/
- https://orm.drizzle.team/docs/overview
- https://www.postgresql.org/docs/
