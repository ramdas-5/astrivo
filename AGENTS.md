# Astrivo — Non-negotiable instructions for autonomous coding agents

## Mission
Build **Astrivo**, a complete, secure, maintainable Next.js real-time community platform. Users create/join **Hubs**, exchange persistent text messages, join live voice rooms, publish camera video, share screens, and administer their communities. Tagline: **A Universe Where Chats and Voices Meet.**

## Read before editing
Read `ASTRIVO_DOCS_INDEX.md` and all `01_` through `24_` Markdown files. At minimum read architecture, schema, HTTP API, realtime protocol, media, security, design, components, scope, screens and acceptance criteria relevant to the active change. These are specifications, not generated marketing copy.

## Mandatory rules
1. **Must** inspect the existing repository, lockfile, package manager, active dependencies, environment and tests before creating or changing project structure. Preserve functioning code and user assets.
2. **Must** keep the brand name **Astrivo** everywhere (no Relevo & Vinco UI copy, no alternate names such as Avarice, VAULTLINE or Discord).
3. **Must** use Next.js App Router + TypeScript + PostgreSQL as the foundation. For live text use an authenticated WebSocket gateway; for media use LiveKit/WebRTC. Redis is coordination/caching, not permanent message storage.
4. **Must** use the `05_DESIGN_FOUNDATIONS.md` semantic tokens. Supplied low-contrast raw palette values must not be used in invalid text/background pairings. The material direction is *tactile, inkless, pressed into a surface*, adapted to a high-density communication product.
5. **Must** create real functional pages and interactions. Every primary action must lead to an implemented backend behavior or a clearly labeled unavailable feature; never simulate success or fabricate realtime participant/video activity.
6. **Must** implement authorization on the server, on every API endpoint, WebSocket event/subscription, media token issuance and file access. Do not rely on hidden buttons or frontend role checks.
7. **Must** validate all untrusted inputs, rate-limit sensitive operations and use appropriate structured logs without secrets or private message bodies.
8. **Must** handle empty/loading/error/permission-denied/offline/reconnect states; must provide responsive and accessible controls.
9. **Must** implement database migrations and repeatable development seeding; never destructively reset user data outside explicitly isolated test/seed environments.
10. **Must** provide `.env.example` without secrets, local development instructions, and automated tests for critical workflows.
11. **Must** prioritize working account -> Hub -> room -> persisted chat -> voice/video -> permissions before speculative AI/social features.
12. **Must** verify each increment by running available checks and reporting exactly what ran, passed, failed and remains blocked. Do not claim unrun tests passed.
13. **Must** never commit API credentials, session secrets, private keys, production database dumps or personal user data.
14. **Must** preserve accessibility: WCAG 2.2 AA target; pointer, touch and keyboard; visible focus; 4.5:1 normal text contrast and 3:1 UI indicators; adaptable layouts.
15. **Must** not copy any protected visual content or product identity from the design reference site. Adapt ideas, not assets or text.

## Work style
- **Must** work autonomously and continue through the requested scope where tools and credentials permit; do not stop after just adding documentation or an attractive landing page.
- **Must** write a concise implementation log in `IMPLEMENTATION_STATUS.md` (create during development): completed areas, incomplete areas, executed tests, decisions and blockers. This is a living delivery artifact, not a substitute for code.
- **Must** maintain schema/API/event compatibility, including tests, during refactors.
- **Should** organize deliveries as functioning vertical slices and use feature flags for unshipped enhancements.
- **Should** prefer established well-maintained libraries, pin versions, and check current official docs before relying on old APIs.
- **Should** avoid unnecessary dependencies, unsafe abstractions, excessive motion and very large client bundles.

## Implementation order
1. Audit repository, write implementation plan and identify dependency risks.
2. Establish monorepo/build scripts, lint/typecheck/tests, configuration and tokenized UI shell.
3. Implement auth, PostgreSQL schema, profile, Hub membership, rooms and permission checks.
4. Implement persistent WebSocket text chat with deduplication, ordering and reconnection.
5. Implement LiveKit voice/video/screen-share with server-authorized grants.
6. Complete essential rooms, invites, member controls, notifications, DMs and moderation.
7. Build/refine remaining routes, responsive behavior, accessibility, tests, deployment and operations.
8. Expand to future functionality only after core exit gates pass.

## Done means
All launch acceptance criteria in `18_ACCEPTANCE_CRITERIA.md` pass; a clean install can start locally; migrations/seeding are reproducible; unauthorized access is demonstrably blocked; messaging persists; voice/video works with valid media configuration; keyboard usage and contrast pass; no dead-end primary actions or false success states; deliver a final honest implementation report.
