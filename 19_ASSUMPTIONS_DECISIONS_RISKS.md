# 19 — Decisions, assumptions and technical risks

## Decisions proposed for v1
| ID | Decision | Reason | Revisit when |
|---|---|---|---|
| ADR-001 | Astrivo is Hub-based web communication, **not** e-commerce | Aligns with user's core idea | Product scope changes |
| ADR-002 | Next.js App Router + TypeScript | Shared web stack and typed contracts | Existing repo requires adaptation |
| ADR-003 | PostgreSQL with Drizzle | Transactional data and migrations | Existing compatible ORM is already in use |
| ADR-004 | Separate Socket.IO gateway | Reliable long-lived chat connections | Deployment infrastructure imposes constraints |
| ADR-005 | Redis for ephemeral state/queues | Multi-instance coordination | Need measured alternative |
| ADR-006 | LiveKit SFU for media | Avoid custom low-level RTC server | Vendor costs/scale justify alternatives |
| ADR-007 | Role-based + resource-based permissions | Private Hub isolation | Policy complexity grows |
| ADR-008 | Message persistence before ack | Prevent false send success | Never compromise durability |
| ADR-009 | Embossed/pressed visual language; original brand | Adapts user-supplied design idea | User provides new references |
| ADR-010 | P0 -> P1 -> P2 vertical slices | Manage risk and product viability | Team/capacity changes |

## Confirmed user requirements
- Project name: **Astrivo**.
- Tagline: **A Universe Where Chats and Voices Meet.**
- Users create or join Hubs.
- Each Hub has real-time text rooms and live voice rooms.
- Members can publish live video while talking.
- Next.js, SQL and other modern technologies.
- Design inspiration: Relevo & Vinco inkless packaging, pressed into material; token-driven, keyboard-first, WCAG 2.2 AA, seven component states, implementation-focused tone.
- Agent should receive root Markdown docs and a detailed build instruction.

## Assumptions requiring validation in implementation
- Web first; mobile responsive, no native mobile app initially.
- PostgreSQL selected as SQL database.
- Managed LiveKit viable for initial beta; local dev alternative documented.
- Initial language English.
- Public Hub discovery is opt-in.
- No paid billing integration until business model validated.
- No guarantee of E2EE for SQL messages without additional dedicated protocol.
- Scope may be phased while ensuring a working core.

## Risks and mitigations
| Risk | Severity | Mitigation |
|---|---|---|
| Role/invite permission bug leaks private messages | Critical | Central policy engine, negative tests, deny by default |
| Duplicate or lost chat on retry/outage | High | DB idempotency nonce, outbox, cursor catch-up |
| Voice media tokens overgrant or ban leaves stale call | Critical | Short-lived scoped grants, active removal, tests |
| Media network behavior/bandwidth unpredictability | High | LiveKit, adaptive streams, devices/region tests, budget alerts |
| Relevo source palette becomes unreadable on black | High | Separate Astrivo semantic tokens, measured contrast |
| Building 60 screens before working backend | High | Vertical slices and AC-based exit gates |
| Third-party service credentials unavailable | Medium | Local dev services, clear blocked state, no mocked success |
| Storage attachments expose user content | High | Private buckets, signed reads, authorization, scan |
| No moderation controls early | High | Minimal report/ban/timeout and audit in beta |
| Admin overreach into private DMs | Critical | Privileged access boundaries, audit, policy review |
| Vendor/dependency breaking changes | Medium | Pin versions and re-check docs |
| P2 AI exposes private content | Critical | Opt-in, permission-scoped retrieval, no hidden training |

## Open decisions for implementing agent to document
1. Existing repository state and precise package versions.
2. Auth provider and session storage strategy.
3. Email provider/dev mail testing workflow.
4. S3 provider and scanning strategy.
5. Managed vs self-hosted LiveKit for each environment.
6. Whether to use one unified message schema or separate Hub/DM models.
7. How to handle public Hub discovery moderation and indexing.
8. Recording/transcription policy, if ever enabled.

Decisions must be logged without blocking unambiguous core work. For unknown operational details, choose secure local defaults and document assumptions explicitly.
