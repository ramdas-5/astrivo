# Astrivo

> **A Universe Where Chats and Voices Meet.**

Astrivo is a modern, secure, web-first real-time community communication platform. Users create or join **Hubs**, exchange persistent text messages with replies and reactions, drop into live voice and video rooms, share screens, and administer communities with granular role-based permissions.

---

## Table of Contents

- [Architectural Overview](#architectural-overview)
- [Design Foundations: "Pressed Signal"](#design-foundations-pressed-signal)
- [Core Features](#core-features)
- [Monorepo Structure](#monorepo-structure)
- [Prerequisites](#prerequisites)
- [Quick Start Guide](#quick-start-guide)
- [Environment Configuration](#environment-configuration)
- [Demo Fixtures & Test Accounts](#demo-fixtures--test-accounts)
- [Automated Testing & Verification](#automated-testing--verification)
- [Security & Privacy Principles](#security--privacy-principles)
- [License](#license)

---

## Architectural Overview

Astrivo is structured as a high-performance **pnpm monorepo** with clear separation of responsibilities:

- **Web Frontend & API**: [Next.js 16](https://nextjs.org/) (App Router, Turbopack, React 19, Tailwind CSS).
- **Persistent Database**: [PostgreSQL](https://www.postgresql.org/) with [Drizzle ORM](https://orm.drizzle.team/) for migrations, schema integrity, and transactions.
- **Real-Time Gateway**: Dedicated [Socket.IO](https://socket.io/) WebSocket service with cookie-based session authentication and Redis fan-out.
- **Media Engine**: [LiveKit](https://livekit.io/) WebRTC for scalable low-latency voice, camera video, and screen sharing with server-authorized grants.
- **Security Primitives**: Adaptive `scrypt` password hashing, opaque keyset cursors, high-entropy session tokens, and timing-safe comparisons.

```mermaid
flowchart TD
    User["Web Client / Browser"]
    Web["Next.js App Router (Port 3000)"]
    Gateway["Realtime Gateway (Port 4001)"]
    DB[("PostgreSQL")]
    LiveKit["LiveKit Media Server"]
    Redis[("Redis (Coordination)")]

    User -->|HTTP / React Server Components| Web
    User -->|WebSocket (Socket.IO)| Gateway
    User -->|WebRTC Media Tracks| LiveKit

    Web -->|Drizzle ORM| DB
    Web -->|Internal Broadcast| Gateway
    Gateway -->|Session Handshake & Outbox| DB
    Gateway <-->|Pub/Sub Fan-out| Redis
    Web -->|Scoped Token Issuance| LiveKit
```

---

## Design Foundations: "Pressed Signal"

Astrivo uses a distinctive tactile, inkless design language:

- **Physical Material Aesthetic**: Surfaces look embossed and debossed into warm dark panels (`shadow-pressed`, `shadow-raised`, `shadow-overlay`).
- **Accessible Typography**: High-legibility [Instrument Sans](https://github.com/stiprous/Instrument-Sans) with semantic hierarchy.
- **Strict Contrast**: Full compliance with **WCAG 2.2 AA** (minimum 4.5:1 text contrast and 3:1 graphical indicator contrast).
- **Responsive States**: Every interactive element supports default, hover, focus-visible, active, disabled, loading, and error states.

---

## Core Features

### 1. Community Hubs & Room Organization
- **Hub Architecture**: Communities with custom icons, descriptions, and privacy modes (public discovery or invite-only).
- **Categorized Channels**: Organize text channels and voice/video stages under custom categories.
- **Granular Permissions**: 5-tier role hierarchy (Owner, Admin, Moderator, Member, Guest) with room-specific overrides where **deny always wins**.
- **Role Escalation Guards**: Server-enforced checks prevent members from granting permissions they do not possess or modifying roles at/above their own rank.

### 2. Persistent Real-Time Messaging
- **Deduplication & Idempotency**: Unique constraint on `(room_id, author_id, client_nonce)` ensures zero duplicate messages on retries.
- **Monotonic Sequence Ordering**: Message streams order chronologically with atomic room sequence numbers.
- **Keyset Cursor Pagination**: URL-safe opaque base64url cursors (`v1:seq`) prevent page-drift during active chats.
- **Rich Interactions**: Threaded reply previews, emoji reactions with live counters, edit histories, soft deletions, and unread badges.

### 3. Voice, Video & Screen Sharing
- **Least-Privilege Media Grants**: The server checks room permissions before issuing join tokens with explicit `microphone`, `camera`, and `screen` capabilities.
- **Honest Connection State**: When LiveKit credentials are not configured, Astrivo displays an informative setup notice rather than simulating fake connections.
- **Moderator Controls**: Server-side participant disconnects, mute requests, and timeout enforcement.

### 4. Direct Messages & Social
- **Private Conversations**: 1-on-1 direct messages and multi-user group chats up to 10 participants.
- **Member Directory & Search**: Multi-entity instant search for Hubs, rooms, and community participants.
- **Notification Center**: Outbox-driven notifications for mentions and direct messages.

### 5. Community Safety & Administration
- **Moderation Queue**: Review reported messages or users with resolution actions (dismiss, warn, kick, timeout, ban).
- **Audit Logging**: Immutable audit logs capturing every administrative action, permission modification, and member sanction.
- **User Privacy Controls**: Active session revocation, block lists, and complete GDPR-compliant account deletion/export requests.

---

## Monorepo Structure

```
astrivo/
├── apps/
│   ├── web/                     # Next.js 16 App Router application
│   │   ├── src/app/             # 60 screen routes across public, app & admin suites
│   │   ├── src/components/      # Reusable UI controls, chat views, dialogs & forms
│   │   └── src/lib/             # Session helpers, theme management & API clients
│   └── realtime/                # Authenticated Socket.IO WebSocket gateway server
│       └── src/                 # Connection handshake, room subscriptions & presence
│
├── packages/
│   ├── contracts/               # Shared TypeScript DTOs, interfaces & Zod validation schemas
│   ├── permissions/             # Permission vocabulary, hierarchy & evaluation engine
│   ├── database/                # Drizzle ORM schema, migrations, connection pool & seeds
│   ├── security/                # Scrypt hashing, random token generation & IP anonymization
│   └── core/                    # Server domain services (hubs, rooms, messages, DMs, media)
│
├── tests/                       # Vitest automated test suite (auth, permissions, chat, media)
├── pnpm-workspace.yaml          # Monorepo workspace configuration
├── package.json                 # Monorepo root scripts & dev dependencies
└── IMPLEMENTATION_STATUS.md     # Verified delivery logs & test execution records
```

---

## Prerequisites

Before running Astrivo locally, ensure you have:

1. **Node.js**: `v22.0.0` or later.
2. **pnpm**: `v12.16.1` or later. Enable via Corepack:
   ```bash
   corepack enable
   ```
3. **PostgreSQL**: Version 16 or newer (local service or Docker).
4. **Redis** *(Optional)*: Required for multi-node gateway scaling; single-node in-memory adapter runs automatically by default.
5. **LiveKit Server** *(Optional)*: Required for WebRTC voice/video. Text messaging runs fully without it.

---

## Quick Start Guide

### 1. Install Dependencies

> **Important**: Always use `pnpm` (not `npm`) due to workspace protocol dependencies:

```bash
pnpm install
```

### 2. Configure Environment

Copy the example environment configuration:

```bash
cp .env.example .env.local
```

Generate a secure random secret for `AUTH_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Update your `.env.local`:
```ini
DATABASE_URL=postgresql://astrivo:local_only@127.0.0.1:5432/astrivo
AUTH_SECRET=your-generated-secret-here
INTERNAL_GATEWAY_SECRET=your-internal-gateway-secret-here
```

### 3. Setup Database & Demo Fixtures

Run the Drizzle migrations to initialize the PostgreSQL schema:

```bash
pnpm db:migrate
```

Seed the database with the pre-configured demo Hubs and user accounts:

```bash
pnpm db:seed
```

### 4. Start Development Servers

Run both the Next.js web application and the WebSocket realtime server concurrently:

```bash
pnpm dev
```

- **Web Application**: [`http://localhost:3000`](http://localhost:3000)
- **Realtime WebSocket Server**: [`http://localhost:4001`](http://localhost:4001)

*(Alternatively, run services independently with `pnpm dev:web` and `pnpm dev:realtime`)*.

---

## Demo Fixtures & Test Accounts

The seed script (`pnpm db:seed`) creates three pre-configured Hubs and five test accounts:

### Pre-Seeded Communities
1. **Study Circle**: Focused academic community with `#questions`, `#resources`, and study voice rooms.
2. **Code Forge**: Developer collaboration Hub with `#general`, `#bugs-and-fixes`, and voice debugging.
3. **Night Shift**: Casual community lounge for evening chats and video meetups.

### Test Accounts
All seeded accounts use the password: `AstrivoDemo!2026`

| Email | Username | Display Name | Role & Hubs |
| :--- | :--- | :--- | :--- |
| `alex@demo.astrivo.invalid` | `alex-demo` | Alex Rivera | Study Circle (Owner), Code Forge (Member) |
| `mira@demo.astrivo.invalid` | `mira-demo` | Mira Chen | Study Circle (Moderator), Night Shift (Member) |
| `devon@demo.astrivo.invalid` | `devon-demo` | Devon Park | Code Forge (Owner), Study Circle (Member) |
| `sam@demo.astrivo.invalid` | `sam-demo` | Sam Okafor | Night Shift (Owner), Code Forge (Member) |
| `moderator@demo.astrivo.invalid` | `moderator-demo` | Rowan Vale | Global Moderator & Safety Staff |

---

## Automated Testing & Verification

Astrivo maintains continuous test coverage across all vertical slices:

```bash
# Run Vitest test suite
pnpm test

# Run TypeScript strict type-checking across all packages
pnpm typecheck

# Run ESLint across the codebase
pnpm lint

# Build production bundle with Next.js Turbopack
pnpm build
```

### Test Coverage Highlights
- **Permissions Engine** ([`tests/permissions.test.ts`](tests/permissions.test.ts)): Validates owner overrides, role combinations, privilege escalation prevention, and room override precedence (**deny always wins**).
- **Zod Contracts** ([`tests/contracts.test.ts`](tests/contracts.test.ts)): Verifies boundary validation for usernames, Hub creation, messages, and reports.
- **Cryptographic Security** ([`tests/auth.test.ts`](tests/auth.test.ts)): Tests `scrypt` hashing with NFKC normalization, SHA-256 tokens, timing-safe string comparison, and IP anonymization.
- **Messaging Idempotency** ([`tests/chat-idempotency.test.ts`](tests/chat-idempotency.test.ts)): Tests keyset cursor serialization/deserialization, negative sequence rejection, and UUID nonces.
- **Media Authorization** ([`tests/media.test.ts`](tests/media.test.ts)): Tests media configuration checks and room permission enforcement for audio/video publishing.

---

## Security & Privacy Principles

1. **Zero Message Surveillance**: Astrivo does not use tracking pixels, ad telemetry, or third-party behavioral analytics.
2. **Anti-Enumeration Protections**: Account recovery and login endpoints provide uniform timing responses to prevent username and email harvesting.
3. **Session Hardening**: Sessions use cryptographically random tokens stored in `HttpOnly`, `SameSite=Lax`, `Secure` cookies. Revocation invalidates all active WebSocket connections immediately.
4. **IP Anonymization**: IP addresses are cryptographically hashed with a rotating secret before any diagnostic or rate-limiting storage.
5. **Least-Privilege LiveKit Access**: Media tokens have a maximum TTL of 15 minutes and include only the capabilities specifically allowed by the user's role in that specific room.

---

## License

Astrivo is licensed under the [MIT License](LICENSE).
