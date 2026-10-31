# 24 — Development fixtures and seeded demo experiences

## Purpose
Create repeatable, clearly synthetic test data to demonstrate realistic Astrivo workflows without exposing any real user information and without falsely representing data as live.

## Fixture Hubs
### Study Circle
- Type: study/community, invite-only.
- Categories: `Welcome`, `Subjects`, `Voice`.
- Text rooms: `#start-here`, `#general`, `#questions`, `#resources`.
- Voice rooms: `Quiet study`, `Group discussion`.
- Roles: Owner, Moderator, Member; private `#moderators` room to test access.

### Code Forge
- Type: software/developer community.
- Text rooms: `#general`, `#frontend`, `#backend`, `#help`.
- Voice rooms: `Pair programming`, `Debug lounge`.
- Include synthetic sample messages with replies and reactions, no real API keys.

### Night Shift
- Type: friends/gaming.
- Text rooms: `#lounge`, `#events`.
- Voice rooms: `Squad voice`, `Casual hangout`.

## Synthetic users
Use deliberately fake names such as `alex-demo`, `mira-demo`, `devon-demo`, `sam-demo`, and `moderator-demo`; use a reserved invalid test email domain and development-only credentials injected by seed script or logged locally in non-sensitive setup instructions. Never use real contacts or user-uploaded personal data.

## Fixture scenarios
1. Valid invitation with limited uses, expired invitation, revoked invitation.
2. Member with normal permissions, admin, moderator and restricted guest.
3. Message list: plain text, reply, edit, reaction, long code/URL, failed-send UI fixture in isolated Storybook/test only.
4. Members with different local presence states; do not imply seeded presence is actually online.
5. Voice room with actual participants only when connected; never seed fictional live SFU participants.
6. One private text room and one restricted media room to validate permissions.
7. Audit events generated via real seed-safe service calls where possible.

## Seed safety
- **Must** run only in nonproduction environments.
- **Must** be deterministic and idempotent by stable fixture identifier.
- **Must** avoid real file uploads unless local object storage is configured.
- **Must** not create fake auth bypass endpoints or dev credentials in production builds.
- **Should** enable a one-click reset only for isolated disposable test environments.

## Design QA story fixtures
Provide component examples for: extremely long Hub names, zero rooms, 500+ message history, many member entries, error states, empty search, loading panel, mobile keyboard open, disabled send, voice permission denied, screen sharing stopped by browser, unread navigation.

## Demo walkthrough
Sign in as owner -> create Hub or open fixture -> invite second account -> join -> send message -> refresh/reconnect -> change role -> open voice -> start camera -> share screen -> leave -> view audit; only steps with configured backend/media services may be marked verified.
