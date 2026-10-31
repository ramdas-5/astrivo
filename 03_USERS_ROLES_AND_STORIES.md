# 03 — Users, roles, permissions and user stories

## Personas
- **New member:** needs a quick invitation flow and welcoming orientation.
- **Active participant:** switches frequently among text, voice and video.
- **Hub owner:** organizes community, delegates controls, understands privacy.
- **Moderator:** resolves reports and uses least-privileged enforcement tools.
- **Platform operator:** monitors platform health without reading private conversations unnecessarily.
- **Accessibility-focused member:** uses keyboard or assistive technologies and reduced motion.

## Scope of roles
**Platform roles** (Super Admin, Platform Admin, Trust & Safety, Support) are separated from **Hub roles** (Owner, Admin, Moderator, Event Host, Member, Guest). Do not make platform-wide admin implicitly a member of private Hubs or grant unrestricted message-reading capability.

## Sample permission keys
- Hub: `hub.view`, `hub.manage`, `hub.invite`, `hub.members.view`, `hub.members.manage`, `hub.roles.manage`, `hub.audit.view`.
- Room: `room.view`, `room.create`, `room.manage`, `room.delete`, `room.permissions.manage`.
- Messages: `message.read`, `message.send`, `message.edit_own`, `message.delete_own`, `message.manage`, `message.react`, `message.attach`.
- Media: `voice.connect`, `voice.speak`, `voice.moderate`, `video.publish`, `screen.publish`.
- Safety: `moderation.view`, `moderation.action`, `moderation.report`.

## Authorization precedence
1. Suspended platform account or banned Hub member: deny.
2. Resource visibility and active membership: check.
3. Immutable owner rules: apply with guarded transfer, avoid accidental lockout.
4. Compute active role grants; merge applicable room overrides using documented allow/deny precedence, deny winning on conflict unless explicit immutable owner policy applies.
5. Evaluate action-specific ownership rules (e.g. edit own message).
6. Reject unauthorized API, event, subscription, media-token and attachment access **server-side**.
7. Return a clear `403 FORBIDDEN` or `404 NOT_FOUND` for sensitive existence-hiding situations, consistently.

## High-value user stories (with definition of success)
- **US-01** As visitor, register and verify email so I can create a Hub; only verified, active account accesses protected pages when policy requires verification.
- **US-02** As member, join via valid invite; expired/revoked/exhausted invite must not grant membership.
- **US-03** As owner, create a category and text room, then see it in the sidebar without refresh.
- **US-04** As member, send a chat message; success appears only after persistence and another member receives it once.
- **US-05** As member, refresh or reconnect; messages and unread cursors reconcile without false loss.
- **US-06** As member, edit my message; other users see an updated state and timestamp.
- **US-07** As member, join voice; voice controls clearly reflect live microphone state.
- **US-08** As member, share camera/screen; I can stop publishing and it terminates at media SDK level.
- **US-09** As moderator, remove an abusive member; revoked access blocks existing WebSocket subscriptions and media renewal/connection.
- **US-10** As owner, configure a role; escalation to a role above my rights is prevented.
- **US-11** As member, block someone; relevant user-facing surfaces respect the relationship.
- **US-12** As keyboard user, reach chat, room list, media controls, menus and dialogs without pointer.
- **US-13** As member, deny microphone permission; see a non-blocking explanation and retry path.
- **US-14** As user, request deletion/export; documented workflows respect legal and retention constraints.

## Role matrix sample
| Action | Owner | Admin | Moderator | Member | Guest |
|---|---:|---:|---:|---:|---:|
| View public/member room | ✓ | ✓ | ✓ | ✓ | restricted |
| Post where permitted | ✓ | ✓ | ✓ | ✓ | conditional |
| Join permitted voice | ✓ | ✓ | ✓ | ✓ | conditional |
| Create/edit room | ✓ | ✓ | conditional | — | — |
| Delete other members' messages | ✓ | ✓ | ✓ | — | — |
| Configure roles | ✓ | conditional | — | — | — |
| Transfer Hub ownership | ✓ only | — | — | — | — |
| Change Hub identity | ✓ | conditional | — | — | — |

*Matrix is a template; fine-grained role permissions are authoritative and must be editable only by sufficiently privileged users.*

## Abuse and edge cases
Conflicting role grants, deleted room while editing, expired invite while accepting, kicked member with active WebSocket, banned member with active LiveKit session, blocked DM peer, deleted user content retention, stale session, concurrent owner transfer, private Hub enumeration, cross-Hub ID guessing. Each must have explicit server-level tests.
