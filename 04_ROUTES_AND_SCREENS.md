# 04 — Route and screen inventory

## Layout contracts
- **Marketing shell:** public landing, features, pricing, discovery preview, policy pages.
- **Auth shell:** focused sign-in, sign-up, recovery and verification flows.
- **Workspace shell:** left Hub rail, room sidebar, primary content, optional context panel, floating voice dock.
- **Settings shell:** grouped settings navigation, autosave or explicit-save as appropriate.
- **Hub admin shell:** permission-guarded management screens and audit views.
- **Platform admin shell:** separate privileged route group, auditable entry and access control.

## Route conventions
`(public)`, `(auth)`, `(app)` are Next.js route groups, not public URL segments. Use stable IDs in route params; provide canonical slugs where safe. All dynamic pages need loading, empty, forbidden/not-found and error boundaries. Never rely only on client route hiding.

## 60 template-level screens
The *route suggestions* below are implementation planning identifiers. They may share reusable layouts and components. Screen count is **not** a mandate to ship unfinished nonfunctional pages in beta.

### Public and authentication (10)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 01 | Landing | `/` | Create account / explore |
| 02 | Features | `/features` | Start Astrivo |
| 03 | Hub discovery preview | `/discover` | View public Hubs |
| 04 | Pricing | `/pricing` | Compare plans; if no billing, transparently mark coming later |
| 05 | Sign in | `/sign-in` | Authenticate |
| 06 | Create account | `/sign-up` | Register |
| 07 | Email verification | `/verify-email` | Verify/resend |
| 08 | Password recovery | `/forgot-password` | Request reset |
| 09 | MFA/passkey challenge | `/auth/challenge` | Verify credential |
| 10 | Invite acceptance | `/invite/[code]` | Join Hub |

### Account and user (10)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 11 | Personal home | `/home` | Open Hub / activity |
| 12 | Public profile | `/u/[username]` | View member or privacy state |
| 13 | Edit profile | `/settings/profile` | Save profile |
| 14 | Friends | `/friends` | Accept/decline requests |
| 15 | DM inbox | `/messages` | Select conversation |
| 16 | Private conversation | `/messages/[id]` | Send message |
| 17 | Notifications | `/notifications` | Open or dismiss item |
| 18 | Activity/history | `/activity` | See permitted history |
| 19 | Account settings | `/settings/account` | Update account info |
| 20 | Privacy & devices | `/settings/privacy` | Manage sessions/blocks |

### Hub and community (12)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 21 | New Hub wizard | `/hubs/new` | Create Hub |
| 22 | Hub directory | `/hubs` | Find/join accessible Hubs |
| 23 | Hub home | `/h/[hubId]` | Enter a room |
| 24 | Text room | `/h/[hubId]/r/[roomId]` | Send message |
| 25 | Voice/video room | `/h/[hubId]/voice/[roomId]` | Join/leave/publish |
| 26 | Member directory | `/h/[hubId]/members` | View members |
| 27 | Room organization | `/h/[hubId]/rooms` | Navigate categories |
| 28 | Events calendar | `/h/[hubId]/events` | Browse events |
| 29 | Event detail | `/h/[hubId]/events/[eventId]` | RSVP/join |
| 30 | Files/media | `/h/[hubId]/media` | Open permitted attachment |
| 31 | Invites | `/h/[hubId]/invites` | Manage invite with permission |
| 32 | Hub welcome/rules | `/h/[hubId]/welcome` | Read/acknowledge rules |

### Hub management (10)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 33 | Admin overview | `/h/[hubId]/admin` | View controls |
| 34 | Appearance settings | `/h/[hubId]/admin/appearance` | Save theme/identity |
| 35 | Room administration | `/h/[hubId]/admin/rooms` | Manage rooms |
| 36 | Role editor | `/h/[hubId]/admin/roles` | Configure permissions |
| 37 | Member administration | `/h/[hubId]/admin/members` | Moderate members |
| 38 | Invite admin | `/h/[hubId]/admin/invites` | Revoke links |
| 39 | Moderation queue | `/h/[hubId]/admin/moderation` | Resolve reports |
| 40 | Audit logs | `/h/[hubId]/admin/audit` | Inspect actions |
| 41 | Hub analytics | `/h/[hubId]/admin/analytics` | Inspect privacy-safe metrics |
| 42 | Integrations | `/h/[hubId]/admin/integrations` | Manage approved integrations |

### Advanced and system (8)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 43 | Orbits | `/orbits` | Explore connected communities (P2) |
| 44 | Pulse | `/pulse` | Join accessible activity (P2) |
| 45 | Nova | `/nova` | Invoke approved assistant (P2) |
| 46 | Spaces | `/spaces` | Enter collaboration space (P2) |
| 47 | Constellations | `/constellations` | Arrange dashboard (P2) |
| 48 | Platform admin | `/admin` | View operator metrics |
| 49 | Trust & Safety | `/admin/trust` | Review platform reports |
| 50 | Diagnostics | `/status` | Read status/help |

### Additional utility screens (10)
| # | Screen | Suggested route | Primary action |
|---|---|---|---|
| 51 | Password update | `/settings/password` | Change password |
| 52 | Notification settings | `/settings/notifications` | Save preferences |
| 53 | Accessibility settings | `/settings/accessibility` | Adjust preferences |
| 54 | Blocked users | `/settings/blocked` | Unblock |
| 55 | Create group DM | `/messages/new` | Start permitted conversation |
| 56 | Hub moderation report | `/h/[hubId]/report` | Submit report |
| 57 | Search results | `/search` | Find accessible results |
| 58 | Account data & deletion | `/settings/data` | Export/delete request |
| 59 | Help and support | `/help` | Read help/contact support |
| 60 | Error/offline recovery | `/offline` | Retry and inspect status |

## Workspace behavior
- Keep primary desktop shell: Hub rail, room sidebar, content, context panel; hide optional panel before shrinking main content below usable width.
- Mobile: use single primary panel with navigable drawers; maintain global voice dock; avoid accidental hangup from navigation.
- Text room: virtualized/paginated message list, sticky composer, unread jump, accessible participant/actions toolbar.
- Voice room: prejoin device check, in-call control dock, participant grid, speaking indicators, leave confirmation when appropriate.
- Admin: clearly label current Hub, show unsaved changes, confirmation for destructive actions, prevent irreversible actions on stale data.

## Screen implementation template
Every screen must specify: required role, API data sources, UI regions, primary/secondary actions, loading, empty, unauthorized, offline, error, form validation, responsive behavior, keyboard/focus behavior and test IDs for key flows. Do not implement an empty shell claiming the feature works.
