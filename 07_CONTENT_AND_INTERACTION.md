# 07 — Content standards, interactions and error copy

## Writing voice
Concise, confident, welcoming, practical and privacy-aware. Astrivo is sophisticated but not pretentious. No exaggerated claims such as "perfectly secure" or "zero latency." Avoid vague "Something went wrong" without a path forward.

## Terminology
- Use **Hub**, **text room**, **voice room**, **Join voice**, **Leave voice**, **Turn camera on**, **Share screen**, **Invite members** consistently.
- Do not call Hubs "servers" in user-facing copy.
- Do not rename established browser permissions; use familiar terms like microphone and camera.
- AI terms (**Orbits**, **Pulse**, **Nova**, **Spaces**) must be introduced with plain-language labels.

## Writing examples
| Context | Preferred copy | Avoid |
|---|---|---|
| Empty Hub | `No rooms yet. Create a text room to start the conversation.` | `Nothing here.` |
| Empty chat | `This room is ready for its first message.` | `No data found.` |
| Pending message | `Sending…` | `Sent` before confirmation |
| Failed send | `Message not sent. Retry` | `Error 500` |
| Join voice | `Join voice` | `Connect` without context |
| Mute status | `Microphone off` | icon-only state |
| Denied mic | `Microphone access is blocked. Check your browser permissions and try again.` | `Audio failed.` |
| Unauthorized | `You don't have access to this room.` | `Unknown error` |
| Expired invite | `This invitation has expired. Ask a Hub administrator for a new link.` | `Invalid request.` |
| Delete message | `Delete this message? This cannot be undone.` | `Are you sure?` |
| No results | `No messages match your search in rooms you can access.` | `Search failed.` |
| Connection loss | `Connection interrupted. Reconnecting…` | `Offline` without context |
| Media ended | `Screen sharing stopped.` | `Stream terminated.` |

## Messaging rules
- Show timestamps in user locale/time zone with accessible full date-time on hover/focus where appropriate.
- Use "Edited" for edited messages; do not silently rewrite another participant's content.
- Use visible pending/failed/sent states; read status is optional and must reflect actual semantics.
- Keep composer's draft on navigation and reconnect when feasible; never print private draft content into telemetry.
- Mentions, links, formatting and embedded media must not bypass content sanitization.

## Confirmation model
- Reversible ordinary actions (e.g., reacting, toggling a star) should use immediate feedback with rollback on failure.
- Destructive, difficult-to-reverse actions (delete Hub, transfer ownership, ban, revoke all invites) **must** use explicit, clear confirmation and server authorization.
- High-risk actions should not be implied by navigation or accidental double clicks.

## Empty, loading, offline and edge content
- Empty = meaningful next step, role-aware CTA.
- Loading = skeleton/progress without layout jump; if duration unknown, avoid arbitrary percentages.
- Offline = show local draft/pending state; hide or disable truly server-dependent actions with explanation.
- Error = what failed + what remains safe + action to retry/contact support.
- Restricted = explain permission without revealing hidden Hub/room data.
- Overflow = wrap long usernames where safe, truncate only with accessible full text.

## SEO / content outside private workspaces
Marketing pages may use metadata, descriptive headings and semantic navigation. Private Hub content, user DMs and invite secrets must not be indexed. Public Hub discovery requires explicit publication policy and moderation.

## Notifications
Use content-minimizing notification templates; do not include private message bodies in email/browser push unless user explicitly opts in and privacy review permits it. Notification preferences must allow Hub/room-level overrides and DND where implemented.

## Internationalization considerations
Code must separate UI strings from business logic, support longer translated labels, avoid hard-coded time formats, and display user time zone appropriately. English is the initial language; future locales are optional.

## Editorial QA
- [ ] Button labels identify the action.
- [ ] Destructive copy names the exact affected resource.
- [ ] Failure copy differentiates retryable and permanent failure.
- [ ] No false delivery, connection or security promises.
- [ ] Error messaging does not reveal sensitive internal details.
- [ ] Voice/video permission explanations are clear.
- [ ] All visible copy uses Astrivo terminology.
