# 20 — Future product innovations (P2)

These are *product ideas*, not permission to ship nonfunctional demos or to defer critical core engineering. Each requires its own privacy review, UX contract, data model, API, abuse cases and acceptance tests before release.

## Astrivo Orbits — Connected communities
- Opt-in network of related Hubs with an explicit federation/partnership invitation.
- Public shared event directory and cross-Hub discovery, without merging room permissions or membership.
- Community trust signal based on transparent moderation and activity; no opaque social-score penalties.
- Cross-Hub identity visible only under user preferences; private room names remain private.
- Security: do not implicitly grant shared-chat or file access based on an Orbit connection.

## Astrivo Pulse — Presence-driven activity
- Personalized panel of accessible live activities, upcoming events, active voice rooms.
- Privacy-respecting grouping; never reveal hidden users/rooms or Invisible accounts.
- Allow preference controls and explicit opt-out.
- Rank on transparent signals (joined Hubs, interests, events) rather than maximizing addiction.

## Astrivo Nova — Optional AI assistant
- Per-Hub explicitly enabled bot with approved room scopes and source citations.
- Ask about approved documents/messages, summarize only content authorized for requestor, generate event agenda and draft moderation suggestions.
- Every request must recheck live permissions; embeddings and summaries must not bypass deleted/hidden room policy.
- Default: disabled. No silent AI training on messages/voice; user/admin consent and provider disclosures where needed.
- Provide transparent source references and visible correction/report mechanisms; generated content is not authoritative.

## Astrivo Spaces — Shared collaboration
- Whiteboards, shared notes, study timer, polls, tasks and workshop mode tied to rooms.
- Realtime CRDT or domain-appropriate conflict-handling approach, not blindly reusing chat transport.
- Permissions and revision history consistent with Hub/room access.
- Avoid excessive UI crowding; shared space coexists with voice dock.

## Astrivo Constellations — Personalized dashboard
- Pin Hubs/rooms, save favorite communities and upcoming events.
- Rearrange workspace without affecting other members' organization.
- Accessible keyboard reordering alternative to drag-and-drop.

## Additional optional modules
- Announcement channels, forum-style rooms, nested threads, rich media embeds.
- Scheduled events and calendar integration, RSVPs, recurring sessions.
- Creator tools: stage sessions, community memberships, event ticketing when legitimate.
- Expanded moderation: automod rule builder, report workflows, transparent appeals.
- Developer platform: scoped bot tokens, OAuth integrations, webhooks and rate limits.
- Rich accessibility: consent-based live captions, translations and voice accessibility tools.
- E2EE: independent evaluated threat model and key management, carefully separated from server-searchable chat.
- Workspaces: dedicated organization roles, audit/report exports and managed policies.

## Product ideas to avoid without strong justification
- Pay-to-access basic security, intrusive tracking, undisclosed recordings, simulated popularity, public sharing of private activity, AI-generated moderation decisions without appeals, automatic cross-Hub permissions, high-cost media autoplay on every screen.

## P2 entry gate
For each feature write a miniature PRD with: user problem, permission boundary, API/schema change, privacy/legal impact, interaction states, accessibility, operating cost, test matrix, rollout/rollback plan and success metric. Only then enable for customers.
