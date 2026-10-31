# Astrivo — Agent-ready root documentation

> **Astrivo** — A Universe Where Chats and Voices Meet. A modern Hub-based real-time communication platform, **not** an e-commerce site.

This folder contains the product, design, engineering, operations and delivery contracts for building Astrivo using Next.js, TypeScript, PostgreSQL, WebSockets, Redis, LiveKit and WebRTC. All Markdown files in this pack are intended to sit directly in the repository root.

## Reading order

1. [`AGENTS.md`](AGENTS.md) — mandatory agent instructions and source-of-truth hierarchy.
2. [`01_PRODUCT_VISION.md`](01_PRODUCT_VISION.md) — product concept, audience and measurable success.
3. [`02_SCOPE_AND_FEATURES.md`](02_SCOPE_AND_FEATURES.md) — launch, v1 and future feature scope.
4. [`03_USERS_ROLES_AND_STORIES.md`](03_USERS_ROLES_AND_STORIES.md) — personas, roles, access rules and stories.
5. [`04_ROUTES_AND_SCREENS.md`](04_ROUTES_AND_SCREENS.md) — route inventory, layouts and screen contracts.
6. [`05_DESIGN_FOUNDATIONS.md`](05_DESIGN_FOUNDATIONS.md) — Astrivo's tactile, inkless-inspired tokens.
7. [`06_COMPONENT_RULES.md`](06_COMPONENT_RULES.md) — states, anatomy, accessibility and interactions.
8. [`07_CONTENT_AND_INTERACTION.md`](07_CONTENT_AND_INTERACTION.md) — UX writing and edge cases.
9. [`08_TECH_ARCHITECTURE.md`](08_TECH_ARCHITECTURE.md) — architecture and operational boundaries.
10. [`09_DATABASE_AND_DATA_LIFECYCLE.md`](09_DATABASE_AND_DATA_LIFECYCLE.md) — PostgreSQL schema and migrations.
11. [`10_HTTP_API.md`](10_HTTP_API.md) — API paths, schemas and error model.
12. [`11_REALTIME_PROTOCOL.md`](11_REALTIME_PROTOCOL.md) — events, delivery, subscriptions and presence.
13. [`12_VOICE_VIDEO_MEDIA.md`](12_VOICE_VIDEO_MEDIA.md) — LiveKit, WebRTC, camera and screen share.
14. [`13_SECURITY_PRIVACY_TRUST.md`](13_SECURITY_PRIVACY_TRUST.md) — security, privacy and safety controls.
15. [`14_REPOSITORY_STANDARDS.md`](14_REPOSITORY_STANDARDS.md) — code layout and engineering conventions.
16. [`15_IMPLEMENTATION_ROADMAP.md`](15_IMPLEMENTATION_ROADMAP.md) — ordered build milestones.
17. [`16_TESTING_QUALITY.md`](16_TESTING_QUALITY.md) — test strategy and automated gates.
18. [`17_DEPLOYMENT_OPERATIONS.md`](17_DEPLOYMENT_OPERATIONS.md) — development and production operations.
19. [`18_ACCEPTANCE_CRITERIA.md`](18_ACCEPTANCE_CRITERIA.md) — traceable acceptance checks.
20. [`19_ASSUMPTIONS_DECISIONS_RISKS.md`](19_ASSUMPTIONS_DECISIONS_RISKS.md) — decisions and known risks.
21. [`20_FUTURE_INNOVATIONS.md`](20_FUTURE_INNOVATIONS.md) — Orbits, Pulse, Nova, Spaces and later work.
22. [`21_ASTRIVO_DESIGN_SKILL.md`](21_ASTRIVO_DESIGN_SKILL.md) — reusable design-authoring skill.
23. [`22_ENVIRONMENT_CONFIGURATION.md`](22_ENVIRONMENT_CONFIGURATION.md) — environment variables and secrets.
24. [`23_AGENT_MASTER_PROMPT.md`](23_AGENT_MASTER_PROMPT.md) — detailed pasteable build instruction.
25. [`24_DEMO_DATA.md`](24_DEMO_DATA.md) — repeatable, non-sensitive development fixtures.

## Source-of-truth order

`AGENTS.md` > security and data contracts > executable API/data specifications > feature and screen contracts > design foundations/components > other recommendations. If two documents conflict, record the issue in the decision log and choose the option that protects user privacy and preserves working core features. Existing working code must be inspected before modifications.

## Implementation principles

- **Must:** Implement working vertical slices, not visually convincing mock screens with fake success states.
- **Must:** Use server-side authorization for every private resource and real-time subscription.
- **Must:** Persist messages durably before delivery acknowledgment.
- **Must:** Treat voice/video separately from text chat: WebSockets for events, WebRTC/LiveKit for media.
- **Must:** Meet WCAG 2.2 AA for covered workflows; retain visible keyboard focus and adequate contrast.
- **Must:** Never require production credentials to run local core features; provide documented dev substitutes.
- **Should:** Prefer simple modular architecture over premature microservices.
- **Should:** Keep progress and blockers visible in repository status, tests and documentation.

## External technical references

- Next.js App Router: https://nextjs.org/docs/app
- LiveKit connection guide: https://docs.livekit.io/intro/basics/connect/
- WCAG 2.2 Quick Reference: https://www.w3.org/WAI/WCAG22/quickref/
- Relevo & Vinco visual inspiration only: https://relevovinco.com/#kit

**Design attribution note:** Relevo & Vinco is not Astrivo's name, brand, business model, or application copy. The supplied reference informs *material qualities* (embossed/debossed, restrained color, soft bevels) only. Never copy branding, website imagery, store pages, or proprietary content.
