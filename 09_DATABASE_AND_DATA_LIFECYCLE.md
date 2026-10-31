# 09 — PostgreSQL data model and lifecycle

## Database principles
- **Must** use PostgreSQL + versioned Drizzle migrations (unless an existing compatible ORM is established and documented).
- **Must** use `uuid` or a documented sortable unique ID strategy consistently; use timezone-aware timestamps (`timestamptz`) and UTC storage.
- **Must** enforce referential integrity, unique constraints, cascading/soft-deletion policy and transaction boundaries.
- **Must** keep all secret tokens hashed at rest if raw secrets are not needed after creation.
- **Must** separate ephemeral presence from persistent membership.
- **Must** query strictly scoped by resource authorization and room membership.

## Identity and account tables
| Table | Key fields | Constraints/notes |
|---|---|---|
| `users` | `id`, `username`, `email`, `display_name`, `avatar_key`, `status`, `created_at`, `deleted_at` | Unique normalized username/email, case-insensitive policy |
| `user_profiles` | `user_id`, `bio`, `banner_key`, `pronouns_optional`, `links_json` | 1:1; no sensitive traits required |
| `auth_accounts` | `user_id`, `provider`, `provider_account_id` | Unique provider identity |
| `auth_sessions` | `id`, `user_id`, `expires_at`, `revoked_at`, `device_hash` | Secure server session or compatible auth adapter |
| `verification_tokens` | `purpose`, `token_hash`, `identifier`, `expires_at`, `used_at` | One-time, expiration-bound |
| `user_preferences` | `user_id`, `theme`, `locale`, `presence_visibility`, `privacy_json` | Persist accessible preferences |
| `user_blocks` | `blocker_user_id`, `blocked_user_id`, `created_at` | Unique pair, no self-block |
| `friendships` | `requester_id`, `recipient_id`, `status`, `created_at` | Canonical pair to prevent duplicates |

## Hubs and authorization
| Table | Key fields | Constraints/notes |
|---|---|---|
| `hubs` | `id`, `owner_id`, `name`, `slug`, `description`, `visibility`, `icon_key`, `created_at`, `deleted_at` | Ownership integrity, slug policy |
| `hub_members` | `hub_id`, `user_id`, `membership_status`, `joined_at` | PK/unique `(hub_id,user_id)` |
| `hub_roles` | `id`, `hub_id`, `name`, `priority`, `is_system` | Unique role name per Hub (case-insensitive) |
| `role_permissions` | `role_id`, `permission_key`, `effect` | effect `allow`/`deny`; composite uniqueness |
| `member_roles` | `hub_id`, `user_id`, `role_id` | Unique triple; foreign role belongs to same Hub |
| `categories` | `id`, `hub_id`, `name`, `sort_index` | Ordered category navigation |
| `rooms` | `id`, `hub_id`, `category_id`, `kind`, `name`, `topic`, `sort_index`, `archived_at` | kind enum, valid category Hub |
| `room_permission_overrides` | `room_id`, `subject_type`, `subject_id`, `permission_key`, `effect` | Unique per subject/key; audit changes |
| `invites` | `id`, `hub_id`, `creator_id`, `token_hash`, `expires_at`, `max_uses`, `used_count`, `revoked_at` | Atomic usage and expiry enforcement |
| `hub_bans` | `hub_id`, `user_id`, `actor_id`, `reason`, `expires_at` | Prevent membership and live re-entry |
| `hub_timeouts` | `hub_id`, `user_id`, `actor_id`, `until`, `scope` | Restrict specified actions |

## Chat and reactions
| Table | Key fields | Constraints/notes |
|---|---|---|
| `messages` | `id`, `room_id`, `author_id`, `client_nonce`, `body`, `created_at`, `edited_at`, `deleted_at` | Unique `(room_id,author_id,client_nonce)`, soft delete |
| `message_reactions` | `message_id`, `user_id`, `reaction_key` | Unique triple |
| `message_pins` | `message_id`, `room_id`, `pinned_by`, `created_at` | Permissioned pin action |
| `message_reads` | `user_id`, `room_id`, `last_read_message_id`, `read_at` | Unique `(user_id,room_id)` |
| `attachments` | `id`, `owner_id`, `object_key`, `mime_type`, `size_bytes`, `scan_status`, `created_at`, `deleted_at` | Restricted access; quarantined before clean |
| `message_attachments` | `message_id`, `attachment_id` | Prevent cross-user unauthorized linkage |
| `outbox_events` | `id`, `aggregate_id`, `event_type`, `payload_json`, `created_at`, `published_at`, `attempts` | Reliable dispatch after transaction |

## DMs and private groups
| Table | Key fields | Constraints/notes |
|---|---|---|
| `conversations` | `id`, `kind`, `title`, `created_by`, `created_at` | kind `dm` / `group` |
| `conversation_members` | `conversation_id`, `user_id`, `joined_at`, `last_read_message_id` | Unique pair |
| `conversation_messages` | `id`, `conversation_id`, `sender_id`, `client_nonce`, `body`, timestamps | Same idempotency principles as room messages |

A unified `conversation` + `message` model is also valid **if** implemented consistently and permission boundaries are tested. Do not duplicate message business logic without reason.

## Voice/video and events
| Table | Key fields | Constraints/notes |
|---|---|---|
| `voice_sessions` | `id`, `room_id`, `media_room_name`, `started_at`, `ended_at` | Server-side metadata, not active-participant truth |
| `voice_participation` | `session_id`, `user_id`, `joined_at`, `left_at` | Minimal data retention policy |
| `hub_events` | `id`, `hub_id`, `creator_id`, `title`, `start_at`, `end_at`, `room_id` | UTC timestamps with user-zone display |
| `event_attendees` | `event_id`, `user_id`, `response` | Unique pair |

## Notifications, moderation and governance
| Table | Key fields | Constraints/notes |
|---|---|---|
| `notifications` | `id`, `user_id`, `type`, `data_json`, `seen_at`, `created_at` | Minimal private payloads |
| `notification_preferences` | `user_id`, `scope_type`, `scope_id`, `settings_json` | Scope belongs to account |
| `moderation_reports` | `id`, `reporter_id`, `hub_id`, `target_type`, `target_id`, `reason`, `status` | Sensitive, restricted access |
| `moderation_actions` | `id`, `actor_id`, `hub_id`, `target_user_id`, `action`, `reason`, `created_at` | Immutable audit of enforcement |
| `audit_logs` | `id`, `actor_id`, `hub_id`, `action`, `target`, `metadata_json`, `created_at` | Restrict access; redact secrets |
| `integrations` | `id`, `hub_id`, `provider`, `config_encrypted`, `status` | Optional P1/P2 |

## Required indexes
- `messages(room_id, created_at DESC, id DESC)` for cursor-based history.
- `messages(room_id, author_id, client_nonce)` UNIQUE for retries.
- `hub_members(user_id, membership_status)` and PK `(hub_id,user_id)`.
- `rooms(hub_id, category_id, sort_index)` and `hub_roles(hub_id, priority)`.
- `notifications(user_id, created_at DESC)` + optional partial unseen index.
- `outbox_events(published_at, created_at)` where unpublished.
- Active invite token hash lookup UNIQUE, with expiry checks done transactionally.
- Search indexes only with access-filtered queries.

## Transaction rules
- Create Hub + owner membership + default roles/categories in a single transaction.
- Accept invite: lock invite or use atomic conditional update, check counts/expiry/revocation and bans; create membership without double-use.
- Create message: validate permission, insert using idempotency nonce, insert outbox event in same transaction, return persisted record.
- Delete room/Hub: guard permission, revoke access, archive safely and dispatch invalidations.
- Role changes: validate no escalation, update, audit and broadcast permission invalidation.

## Data retention and deletion
- **Must** document retention by category: messages, edits/deletes, presence, media session metadata, logs, deleted-account records, moderation evidence and uploaded files.
- **Must** handle removal of uploaded objects after permitted retention, with safe object-key ownership verification.
- **Must** provide account export/deletion workflows without accidentally exposing other users' data.
- **Should** use short retention for presence/diagnostics and minimized sensitive logs.
- **Must** run backup/restore drills; data deletion policy must consider justified legal holds and community safety evidence where applicable.

## Migration and integrity gates
- [ ] Fresh database migrates successfully.
- [ ] Repeated migrate is idempotent.
- [ ] Seed works only in isolated dev/test environments.
- [ ] Unique nonce prevents duplicated messages.
- [ ] Invalid cross-Hub role/room/attachment relationships rejected.
- [ ] Soft deletion does not accidentally reveal private content.
