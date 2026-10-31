# 15 — Implementation roadmap and delivery milestones

## Strategy
Build vertical slices across database -> service -> API/event -> frontend -> test -> deploy. Do not generate 60 decorative screens in place of usable core workflows. Phases below are ordered, but UI refinement and security testing happen continuously.

## Phase 0 — Repository audit (exit: architecture agreed)
- Detect current project state, package manager, files, lockfile and source control.
- Inventory working features; compare to specifications and document deltas.
- Establish `IMPLEMENTATION_STATUS.md` with checkable milestones.
- Choose production/development infrastructure and auth strategy; record ADRs.
- Validate current official docs and versions, set up `.env.example`.

## Phase 1 — Foundation (exit: app builds and authenticates)
- Monorepo or compatible modules; scripts for lint/typecheck/test/build.
- Tailwind semantic tokens and reusable application shells.
- Reusable primitives: button, field, dialog, nav, toast, empty/error/skeleton.
- PostgreSQL, Drizzle migrations, user tables, auth and protected routes.
- Registration / login / reset / profile and safe fallback flow for unconfigured dev emails.
- Test authorized and unauthorized route behavior.

## Phase 2 — Communities and permissions (exit: Hub workflow works)
- Hub CRUD, owner role, invitations and membership.
- Categories, text/voice room CRUD, member directory.
- Central permission engine + role hierarchy + room authorization.
- Workspace Hub rail and room sidebar with real SQL data.
- Negative tests for cross-Hub access and bad invite links.

## Phase 3 — Real chat (exit: persistent multi-browser text works)
- Message schema, idempotency nonce, indexed pagination, outbox.
- Authenticated realtime gateway + room subscription + Redis coordination.
- Composer with optimistic pending/ack/failed; accessible message list.
- Reactions/replies/edit/delete, typing, read/unread, reconnect catchup.
- Multi-browser tests, retry tests, background reconnect tests.

## Phase 4 — Live media (exit: user can communicate by audio/video)
- LiveKit instance configuration and media token service.
- Voice join/leave, mute, participant list, device control.
- Camera on/off, video tiles, screen sharing, browser permission errors.
- Permission revocation and ban enforcement for active media participants.
- Two-client functional media verification on supported browsers.

## Phase 5 — Product completeness (exit: launch-beta criteria met)
- DM experience and in-app notifications (if scope P0/P1 placement confirmed).
- Moderation reports, bans/timeouts, audit history, invites UI.
- Settings, accessibility controls, search (basic), uploads when storage is configured.
- Mobile layout, keyboard flows, contrast, error pages and responsive states.
- Deployment preparation, monitoring, backups and security review.

## Phase 6 — Launch hardening (exit: controlled public beta)
- Performance/load tests, optimized DB indexes and media settings.
- Dependency/security audits, restore drills, redacted logs, rate limits.
- Production secrets, DNS, HTTPS, staging validation and rollback.
- Test with a small group; collect errors and incident data, fix blocker issues.
- Document support, privacy and acceptable use policy based on actual operation.

## Phase 7 — Differentiators (defer until P0 stable)
Implement Orbits, Pulse, Nova, Spaces, advanced search, events, creator tools and other features as individually gated products with their own privacy and performance reviews.

## Vertical slice acceptance format
For each scope item:
1. Schema/migration exists and succeeds.
2. Service/API/event functionality exists, with authorization.
3. UI has default/loading/error/empty/disabled/accessible states.
4. Multi-user behavior works where relevant.
5. Unit/integration/E2E tests run and results are recorded.
6. Feature documented and usable without fake success.

## Suggested beta timeline
- Weeks 1–3: foundations and Hub membership.
- Weeks 4–6: reliable chat.
- Weeks 7–10: media.
- Weeks 11–13: moderation, settings, polish.
- Weeks 14–16: hardening and beta preparation.
This is an illustrative **small experienced team** estimate, not a deadline or solo-developer promise. More features, integrations and security assurance will require more time.

## Work-log template (`IMPLEMENTATION_STATUS.md`, created by agent)
```md
# Astrivo implementation status
Updated: YYYY-MM-DD
## Completed (with commit/path/test evidence)
## In progress
## Not implemented
## Decisions / deviations
## Blockers and missing credentials
## Commands run and actual results
## Next highest-value vertical slice
```
