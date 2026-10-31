import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

/* ── Enums ────────────────────────────────────────────────────────────────── */

export const userStatusEnum = pgEnum('user_status', ['active', 'suspended', 'deleted']);
export const hubVisibilityEnum = pgEnum('hub_visibility', ['private', 'public']);
export const membershipStatusEnum = pgEnum('membership_status', [
  'active',
  'left',
  'kicked',
  'banned',
]);
export const roomKindEnum = pgEnum('room_kind', ['text', 'voice']);
export const permissionEffectEnum = pgEnum('permission_effect', ['allow', 'deny']);
export const overrideSubjectEnum = pgEnum('override_subject', ['role', 'user']);
export const conversationKindEnum = pgEnum('conversation_kind', ['dm', 'group']);
export const notificationTypeEnum = pgEnum('notification_type', [
  'mention',
  'dm',
  'invite',
  'system',
  'moderation',
]);
export const reportStatusEnum = pgEnum('report_status', ['open', 'resolved', 'dismissed']);
export const moderationActionEnum = pgEnum('moderation_action', [
  'kick',
  'ban',
  'unban',
  'timeout',
  'role_change',
  'message_delete',
  'room_delete',
  'invite_revoke',
]);
export const emailStatusEnum = pgEnum('email_status', ['pending', 'sent', 'failed']);
export const themeEnum = pgEnum('theme', ['dark', 'light', 'system']);
export const presenceVisibilityEnum = pgEnum('presence_visibility', [
  'online',
  'away',
  'invisible',
]);
export const densityEnum = pgEnum('message_density', ['comfortable', 'compact']);
export const dmPrivacyEnum = pgEnum('dm_privacy', ['everyone', 'shared_hubs', 'nobody']);

const createdAt = () =>
  timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();

/* ── Identity ─────────────────────────────────────────────────────────────── */

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull(),
    usernameNormalized: text('username_normalized').notNull(),
    email: text('email').notNull(),
    emailNormalized: text('email_normalized').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name').notNull(),
    avatarColor: text('avatar_color').notNull().default('#D4B08F'),
    status: userStatusEnum('status').notNull().default('active'),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('users_username_norm_uq').on(table.usernameNormalized),
    uniqueIndex('users_email_norm_uq').on(table.emailNormalized),
  ],
);

export const userProfiles = pgTable('user_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  bio: text('bio'),
  pronouns: text('pronouns'),
  location: text('location'),
  links: jsonb('links').$type<string[]>().notNull().default([]),
  updatedAt: updatedAt(),
});

export const userPreferences = pgTable('user_preferences', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  theme: themeEnum('theme').notNull().default('dark'),
  presenceVisibility: presenceVisibilityEnum('presence_visibility').notNull().default('online'),
  reducedMotion: boolean('reduced_motion').notNull().default(false),
  messageDensity: densityEnum('message_density').notNull().default('comfortable'),
  dmPrivacy: dmPrivacyEnum('dm_privacy').notNull().default('shared_hubs'),
  updatedAt: updatedAt(),
});

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    userAgent: text('user_agent'),
    ipHash: text('ip_hash'),
    createdAt: createdAt(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('auth_sessions_token_uq').on(table.tokenHash),
    index('auth_sessions_user_idx').on(table.userId, table.expiresAt),
  ],
);

export const verificationTokens = pgTable(
  'verification_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: text('purpose').notNull(),
    tokenHash: text('token_hash').notNull(),
    identifier: text('identifier').notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('verification_tokens_hash_uq').on(table.tokenHash),
    index('verification_tokens_user_idx').on(table.userId, table.purpose),
  ],
);

export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    toEmail: text('to_email').notNull(),
    subject: text('subject').notNull(),
    bodyText: text('body_text').notNull(),
    status: emailStatusEnum('status').notNull().default('pending'),
    createdAt: createdAt(),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'date' }),
    error: text('error'),
  },
  (table) => [index('email_outbox_created_idx').on(table.createdAt)],
);

export const userBlocks = pgTable(
  'user_blocks',
  {
    blockerId: uuid('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: uuid('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index('user_blocks_blocked_idx').on(table.blockedId),
  ],
);

/* ── Hubs & authorization ─────────────────────────────────────────────────── */

export const hubs = pgTable(
  'hubs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    visibility: hubVisibilityEnum('visibility').notNull().default('private'),
    iconKey: text('icon_key').notNull().default('orbit'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('hubs_slug_uq').on(table.slug),
    index('hubs_visibility_idx').on(table.visibility, table.createdAt),
  ],
);

export const hubMembers = pgTable(
  'hub_members',
  {
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    membershipStatus: membershipStatusEnum('membership_status').notNull().default('active'),
    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    invitedBy: uuid('invited_by').references(() => users.id, { onDelete: 'set null' }),
  },
  (table) => [
    primaryKey({ columns: [table.hubId, table.userId] }),
    index('hub_members_user_status_idx').on(table.userId, table.membershipStatus),
  ],
);

export const hubRoles = pgTable(
  'hub_roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    key: text('key').notNull(),
    name: text('name').notNull(),
    priority: integer('priority').notNull().default(0),
    isSystem: boolean('is_system').notNull().default(false),
    color: text('color').notNull().default('muted'),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('hub_roles_key_uq').on(table.hubId, table.key),
    index('hub_roles_hub_priority_idx').on(table.hubId, table.priority),
  ],
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => hubRoles.id, { onDelete: 'cascade' }),
    permissionKey: text('permission_key').notNull(),
    effect: permissionEffectEnum('effect').notNull().default('allow'),
  },
  (table) => [
    uniqueIndex('role_permissions_uq').on(table.roleId, table.permissionKey),
    index('role_permissions_role_idx').on(table.roleId),
  ],
);

export const memberRoles = pgTable(
  'member_roles',
  {
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => hubRoles.id, { onDelete: 'cascade' }),
    assignedAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.hubId, table.userId, table.roleId] }),
    index('member_roles_user_idx').on(table.userId),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    sortIndex: integer('sort_index').notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [index('categories_hub_sort_idx').on(table.hubId, table.sortIndex)],
);

export const rooms = pgTable(
  'rooms',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'set null' }),
    kind: roomKindEnum('kind').notNull(),
    name: text('name').notNull(),
    topic: text('topic'),
    sortIndex: integer('sort_index').notNull().default(0),
    slowModeSeconds: integer('slow_mode_seconds').notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [index('rooms_hub_category_sort_idx').on(table.hubId, table.categoryId, table.sortIndex)],
);

export const roomPermissionOverrides = pgTable(
  'room_permission_overrides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    subjectType: overrideSubjectEnum('subject_type').notNull(),
    subjectId: uuid('subject_id').notNull(),
    permissionKey: text('permission_key').notNull(),
    effect: permissionEffectEnum('effect').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('room_overrides_uq').on(
      table.roomId,
      table.subjectType,
      table.subjectId,
      table.permissionKey,
    ),
  ],
);

export const invites = pgTable(
  'invites',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
    maxUses: integer('max_uses').notNull().default(10),
    usedCount: integer('used_count').notNull().default(0),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('invites_token_uq').on(table.tokenHash),
    index('invites_hub_idx').on(table.hubId, table.createdAt),
  ],
);

export const hubBans = pgTable(
  'hub_bans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: text('reason'),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('hub_bans_uq').on(table.hubId, table.userId)],
);

export const hubTimeouts = pgTable(
  'hub_timeouts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    until: timestamp('until', { withTimezone: true, mode: 'date' }).notNull(),
    scope: text('scope').notNull().default('send'),
    createdAt: createdAt(),
  },
  (table) => [index('hub_timeouts_active_idx').on(table.hubId, table.userId, table.until)],
);

/* ── Chat ─────────────────────────────────────────────────────────────────── */

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    seq: bigserial('seq', { mode: 'number' }).notNull(),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientNonce: text('client_nonce').notNull(),
    body: text('body').notNull(),
    replyToId: uuid('reply_to_id').references((): AnyPgColumn => messages.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    editedAt: timestamp('edited_at', { withTimezone: true, mode: 'date' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('messages_nonce_uq').on(table.roomId, table.authorId, table.clientNonce),
    index('messages_room_seq_idx').on(table.roomId, table.seq.desc()),
    index('messages_author_idx').on(table.authorId),
  ],
);

export const messageReactions = pgTable(
  'message_reactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reactionKey: text('reaction_key').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('message_reactions_uq').on(table.messageId, table.userId, table.reactionKey),
    index('message_reactions_message_idx').on(table.messageId),
  ],
);

export const messageReads = pgTable(
  'message_reads',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roomId: uuid('room_id')
      .notNull()
      .references(() => rooms.id, { onDelete: 'cascade' }),
    lastReadSeq: bigint('last_read_seq', { mode: 'number' }).notNull().default(0),
    readAt: timestamp('read_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.roomId] })],
);

export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    aggregateType: text('aggregate_type').notNull(),
    aggregateId: uuid('aggregate_id').notNull(),
    eventType: text('event_type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    createdAt: createdAt(),
    publishedAt: timestamp('published_at', { withTimezone: true, mode: 'date' }),
    attempts: integer('attempts').notNull().default(0),
  },
  (table) => [index('outbox_unpublished_idx').on(table.publishedAt, table.createdAt)],
);

/* ── Direct messages ──────────────────────────────────────────────────────── */

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kind: conversationKindEnum('kind').notNull(),
    title: text('title'),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [index('conversations_last_message_idx').on(table.lastMessageAt)],
);

export const conversationMembers = pgTable(
  'conversation_members',
  {
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    lastReadSeq: bigint('last_read_seq', { mode: 'number' }).notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.conversationId, table.userId] }),
    index('conversation_members_user_idx').on(table.userId),
  ],
);

export const conversationMessages = pgTable(
  'conversation_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    seq: bigserial('seq', { mode: 'number' }).notNull(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientNonce: text('client_nonce').notNull(),
    body: text('body').notNull(),
    createdAt: createdAt(),
    editedAt: timestamp('edited_at', { withTimezone: true, mode: 'date' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('conversation_messages_nonce_uq').on(
      table.conversationId,
      table.senderId,
      table.clientNonce,
    ),
    index('conversation_messages_seq_idx').on(table.conversationId, table.seq.desc()),
  ],
);

/* ── Voice metadata ───────────────────────────────────────────────────────── */

export const voiceSessions = pgTable('voice_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  roomId: uuid('room_id')
    .notNull()
    .references(() => rooms.id, { onDelete: 'cascade' }),
  mediaRoomName: text('media_room_name').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }),
});

export const voiceParticipation = pgTable(
  'voice_participation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => voiceSessions.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    leftAt: timestamp('left_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [index('voice_participation_session_idx').on(table.sessionId)],
);

/* ── Notifications, moderation, audit ─────────────────────────────────────── */

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: notificationTypeEnum('type').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    seenAt: timestamp('seen_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [index('notifications_user_created_idx').on(table.userId, table.createdAt.desc())],
);

export const moderationReports = pgTable(
  'moderation_reports',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    targetType: text('target_type').notNull(),
    targetId: uuid('target_id').notNull(),
    targetUserId: uuid('target_user_id').references(() => users.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    details: text('details'),
    status: reportStatusEnum('status').notNull().default('open'),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [index('reports_hub_status_idx').on(table.hubId, table.status, table.createdAt)],
);

export const moderationActions = pgTable(
  'moderation_actions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    hubId: uuid('hub_id')
      .notNull()
      .references(() => hubs.id, { onDelete: 'cascade' }),
    targetUserId: uuid('target_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: moderationActionEnum('action').notNull(),
    reason: text('reason'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index('moderation_actions_hub_idx').on(table.hubId, table.createdAt.desc())],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    hubId: uuid('hub_id').references(() => hubs.id, { onDelete: 'cascade' }),
    action: text('action').notNull(),
    targetType: text('target_type'),
    targetId: text('target_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [index('audit_logs_hub_created_idx').on(table.hubId, table.createdAt.desc())],
);

/* ── Inferred row types ───────────────────────────────────────────────────── */

export type UserRow = typeof users.$inferSelect;
export type HubRow = typeof hubs.$inferSelect;
export type HubMemberRow = typeof hubMembers.$inferSelect;
export type HubRoleRow = typeof hubRoles.$inferSelect;
export type RoomRow = typeof rooms.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
export type InviteRow = typeof invites.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type ConversationRow = typeof conversations.$inferSelect;

export const schemaTables = {
  users,
  userProfiles,
  userPreferences,
  authSessions,
  verificationTokens,
  emailOutbox,
  userBlocks,
  hubs,
  hubMembers,
  hubRoles,
  rolePermissions,
  memberRoles,
  categories,
  rooms,
  roomPermissionOverrides,
  invites,
  hubBans,
  hubTimeouts,
  messages,
  messageReactions,
  messageReads,
  outboxEvents,
  conversations,
  conversationMembers,
  conversationMessages,
  voiceSessions,
  voiceParticipation,
  notifications,
  moderationReports,
  moderationActions,
  auditLogs,
};

export const updatedAtTrigger = sql`now()`;
