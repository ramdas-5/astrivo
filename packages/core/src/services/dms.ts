import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import {
  conversationMembers,
  conversationMessages,
  conversations,
  outboxEvents,
  users,
  type Database,
} from '@astrivo/database';
import {
  uuidSchema,
  type ConversationDetailDto,
  type ConversationMemberDto,
  type ConversationMessageDto,
  type ConversationSummaryDto,
} from '@astrivo/contracts';
import { forbidden, notFound, validation } from '../errors';
import { asExecutor } from '../db';
import { decodeCursor, encodeCursor } from '../cursor';
import {
  areAcceptedFriends,
  friendshipPairKey,
  listAcceptedFriendIds,
} from './friendships';
import { assertConversationAccess } from './conversation-access';
import { getPresenceMap } from './presence';
import {
  claimConversationMessageAttachments,
  loadAttachmentsForConversationMessages,
  normalizeAttachmentIds,
} from './attachments';

/**
 * Creates (or returns) the one DM conversation for an accepted friend pair.
 * Runs inside the caller's transaction so accepting a request also creates the
 * conversation atomically.
 */
export async function ensureDmConversationInTx(
  db: Database,
  userA: string,
  userB: string,
): Promise<string> {
  const dmKey = friendshipPairKey(userA, userB);
  const [existing] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.dmKey, dmKey))
    .limit(1);

  let conversationId = existing?.id ?? null;
  if (!conversationId) {
    const [created] = await db
      .insert(conversations)
      .values({ kind: 'dm', createdBy: userA, dmKey })
      .onConflictDoNothing()
      .returning({ id: conversations.id });
    conversationId = created?.id ?? null;
    if (!conversationId) {
      const [again] = await db
        .select({ id: conversations.id })
        .from(conversations)
        .where(eq(conversations.dmKey, dmKey))
        .limit(1);
      conversationId = again?.id ?? null;
    }
  }
  if (!conversationId) throw new Error('Failed to resolve direct conversation');

  await db
    .insert(conversationMembers)
    .values([
      { conversationId, userId: userA },
      { conversationId, userId: userB },
    ])
    .onConflictDoNothing();

  return conversationId;
}

export async function startDmConversation(
  db: Database,
  userId: string,
  otherUserId: string,
): Promise<ConversationDetailDto> {
  if (!uuidSchema.safeParse(otherUserId).success) {
    throw notFound('That person could not be found.');
  }
  if (userId === otherUserId) throw validation('Choose another person to message.');

  const [other] = await db
    .select({ id: users.id, status: users.status, deletedAt: users.deletedAt })
    .from(users)
    .where(eq(users.id, otherUserId))
    .limit(1);
  if (!other || other.status !== 'active' || other.deletedAt) {
    throw notFound('That person could not be found.');
  }
  if (!(await areAcceptedFriends(db, userId, otherUserId))) {
    throw forbidden('You can only message people who have accepted your friend request.');
  }

  const conversationId = await db.transaction((tx) =>
    ensureDmConversationInTx(asExecutor(tx), userId, otherUserId),
  );
  return getConversation(db, conversationId, userId);
}

interface MemberRow {
  conversationId: string;
  id: string;
  username: string;
  displayName: string;
  color: string;
}

async function loadMembers(
  db: Database,
  conversationIds: string[],
): Promise<Map<string, ConversationMemberDto[]>> {
  const map = new Map<string, ConversationMemberDto[]>();
  if (conversationIds.length === 0) return map;

  const rows: MemberRow[] = await db
    .select({
      conversationId: conversationMembers.conversationId,
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
    })
    .from(conversationMembers)
    .innerJoin(users, eq(users.id, conversationMembers.userId))
    .where(inArray(conversationMembers.conversationId, conversationIds));

  const presence = await getPresenceMap(
    db,
    rows.map((row) => row.id),
  );

  for (const row of rows) {
    const state = presence.get(row.id);
    const member: ConversationMemberDto = {
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      color: row.color,
      online: state?.online ?? false,
      lastSeenAt: state?.lastSeenAt ?? null,
    };
    const list = map.get(row.conversationId) ?? [];
    list.push(member);
    map.set(row.conversationId, list);
  }
  return map;
}

export async function listConversations(
  db: Database,
  userId: string,
): Promise<ConversationSummaryDto[]> {
  const base = await db
    .select({
      id: conversations.id,
      lastMessageAt: conversations.lastMessageAt,
      lastReadSeq: conversationMembers.lastReadSeq,
      lastBody: sql<string | null>`(
        select m.body from conversation_messages m
        where m.conversation_id = ${conversations.id} and m.deleted_at is null
        order by m.seq desc limit 1
      )`,
      lastHasAttachments: sql<boolean>`coalesce((
        select exists(
          select 1 from attachments a
          where a.conversation_message_id = (
            select m.id from conversation_messages m
            where m.conversation_id = ${conversations.id} and m.deleted_at is null
            order by m.seq desc limit 1
          )
        )
      ), false)`,
      unread: sql<number>`(
        select count(*)::int from conversation_messages m
        where m.conversation_id = ${conversations.id}
          and m.seq > ${conversationMembers.lastReadSeq}
          and m.sender_id <> ${userId}
          and m.deleted_at is null
      )`,
    })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(eq(conversationMembers.userId, userId))
    .orderBy(desc(conversations.lastMessageAt));

  const members = await loadMembers(
    db,
    base.map((row) => row.id),
  );
  const friendIds = new Set(await listAcceptedFriendIds(db, userId));

  const summaries: ConversationSummaryDto[] = [];
  for (const row of base) {
    const people = members.get(row.id) ?? [];
    const other = people.find((person) => person.id !== userId) ?? null;
    // A conversation with someone who is no longer an accepted friend stays
    // hidden and inaccessible until they are friends again.
    if (!other || !friendIds.has(other.id)) continue;

    const body = row.lastBody?.trim() ?? '';
    const preview = body
      ? body.slice(0, 120)
      : row.lastHasAttachments
        ? 'Sent an attachment'
        : null;

    summaries.push({
      id: row.id,
      kind: 'dm',
      title: other.displayName,
      members: people,
      otherUser: other,
      lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
      lastMessagePreview: preview,
      unreadCount: Number(row.unread ?? 0),
    });
  }

  summaries.sort((a, b) => {
    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
    return bTime - aTime;
  });
  return summaries;
}

export async function getConversation(
  db: Database,
  conversationId: string,
  userId: string,
): Promise<ConversationDetailDto> {
  const access = await assertConversationAccess(db, conversationId, userId);

  const [conversation] = await db
    .select({
      id: conversations.id,
      kind: conversations.kind,
      createdBy: conversations.createdBy,
      createdAt: conversations.createdAt,
    })
    .from(conversations)
    .where(eq(conversations.id, access.conversationId))
    .limit(1);
  if (!conversation) throw notFound('That conversation could not be found.');

  const members = (await loadMembers(db, [conversationId])).get(conversationId) ?? [];
  const otherUser = members.find((member) => member.id !== userId) ?? null;

  return {
    id: conversation.id,
    kind: 'dm',
    createdBy: conversation.createdBy,
    createdAt: conversation.createdAt.toISOString(),
    members,
    otherUser,
  };
}

interface ConversationMessageJoined {
  id: string;
  seq: number;
  conversationId: string;
  body: string;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorColor: string;
}

function toMessageDto(
  row: ConversationMessageJoined,
  attachments: ConversationMessageDto['attachments'],
): ConversationMessageDto {
  const deleted = Boolean(row.deletedAt);
  return {
    id: row.id,
    seq: Number(row.seq),
    conversationId: row.conversationId,
    author: {
      id: row.authorId,
      username: row.authorUsername,
      displayName: row.authorDisplayName,
      color: row.authorColor,
    },
    body: deleted ? '' : row.body,
    attachments: deleted ? [] : attachments,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

export async function listConversationMessages(
  db: Database,
  conversationId: string,
  userId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<{ messages: ConversationMessageDto[]; nextCursor: string | null; hasMore: boolean }> {
  await assertConversationAccess(db, conversationId, userId);
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

  let before: number | null = null;
  if (options.cursor) {
    before = decodeCursor(options.cursor);
    if (before === null) throw validation('That message cursor is not valid.');
  }

  const conditions = [eq(conversationMessages.conversationId, conversationId)];
  if (before !== null) conditions.push(lt(conversationMessages.seq, before));

  const rows: ConversationMessageJoined[] = await db
    .select({
      id: conversationMessages.id,
      seq: conversationMessages.seq,
      conversationId: conversationMessages.conversationId,
      body: conversationMessages.body,
      createdAt: conversationMessages.createdAt,
      editedAt: conversationMessages.editedAt,
      deletedAt: conversationMessages.deletedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: users.displayName,
      authorColor: users.avatarColor,
    })
    .from(conversationMessages)
    .innerJoin(users, eq(users.id, conversationMessages.senderId))
    .where(and(...conditions))
    .orderBy(desc(conversationMessages.seq))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit).reverse();
  const attachmentMap = await loadAttachmentsForConversationMessages(
    db,
    page.map((row) => row.id),
  );
  const messages = page.map((row) => toMessageDto(row, attachmentMap.get(row.id) ?? []));

  const oldest = messages[0];
  return {
    messages,
    hasMore,
    nextCursor: hasMore && oldest ? encodeCursor(oldest.seq) : null,
  };
}

export async function loadConversationMessageDto(
  db: Database,
  messageId: string,
): Promise<ConversationMessageDto | null> {
  if (!uuidSchema.safeParse(messageId).success) return null;
  const [row]: ConversationMessageJoined[] = await db
    .select({
      id: conversationMessages.id,
      seq: conversationMessages.seq,
      conversationId: conversationMessages.conversationId,
      body: conversationMessages.body,
      createdAt: conversationMessages.createdAt,
      editedAt: conversationMessages.editedAt,
      deletedAt: conversationMessages.deletedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: users.displayName,
      authorColor: users.avatarColor,
    })
    .from(conversationMessages)
    .innerJoin(users, eq(users.id, conversationMessages.senderId))
    .where(eq(conversationMessages.id, messageId))
    .limit(1);
  if (!row) return null;
  const attachmentMap = await loadAttachmentsForConversationMessages(db, [row.id]);
  return toMessageDto(row, attachmentMap.get(row.id) ?? []);
}

export interface SendConversationMessageInput {
  conversationId: string;
  senderId: string;
  clientNonce: string;
  body: string;
  attachmentIds?: string[];
}

export async function sendConversationMessage(
  db: Database,
  input: SendConversationMessageInput,
): Promise<{
  message: ConversationMessageDto;
  created: boolean;
  outboxId: string | null;
  recipientIds: string[];
}> {
  const access = await assertConversationAccess(db, input.conversationId, input.senderId);
  const body = input.body.replace(/\u0000/g, '').trim();
  const attachmentIds = normalizeAttachmentIds(input.attachmentIds);
  if (body.length === 0 && attachmentIds.length === 0) {
    throw validation('Write a message or attach a file first.');
  }
  if (body.length > 4000) throw validation('Messages are limited to 4000 characters.');

  const result = await db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const inserted = await tx
      .insert(conversationMessages)
      .values({
        conversationId: input.conversationId,
        senderId: input.senderId,
        clientNonce: input.clientNonce,
        body,
      })
      .onConflictDoNothing()
      .returning({ id: conversationMessages.id });

    if (inserted.length === 0) {
      const [existing] = await tx
        .select({ id: conversationMessages.id })
        .from(conversationMessages)
        .where(
          and(
            eq(conversationMessages.conversationId, input.conversationId),
            eq(conversationMessages.senderId, input.senderId),
            eq(conversationMessages.clientNonce, input.clientNonce),
          ),
        )
        .limit(1);
      if (!existing) throw new Error('Idempotent DM insert failed to resolve');
      await claimConversationMessageAttachments(executor, input.senderId, attachmentIds, existing.id);
      return { id: existing.id, created: false, outboxId: null as string | null };
    }

    const messageId = inserted[0]?.id;
    if (!messageId) throw new Error('DM insert returned no row');

    await tx
      .update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, input.conversationId));

    await claimConversationMessageAttachments(executor, input.senderId, attachmentIds, messageId);

    const [outbox] = await tx
      .insert(outboxEvents)
      .values({
        aggregateType: 'conversation_message',
        aggregateId: messageId,
        eventType: 'conversation:message:created',
        payload: {
          conversationId: input.conversationId,
          messageId,
          senderId: input.senderId,
        },
      })
      .returning({ id: outboxEvents.id });

    return { id: messageId, created: true, outboxId: outbox?.id ?? null };
  });

  const message = await loadConversationMessageDto(db, result.id);
  if (!message) throw new Error('Failed to load persisted DM');

  return {
    message,
    created: result.created,
    outboxId: result.outboxId,
    recipientIds: [access.otherUserId],
  };
}

export async function markConversationRead(
  db: Database,
  conversationId: string,
  userId: string,
  messageSeq: number,
): Promise<void> {
  await assertConversationAccess(db, conversationId, userId);
  await db
    .update(conversationMembers)
    .set({ lastReadSeq: sql`greatest(${conversationMembers.lastReadSeq}, ${messageSeq}::bigint)` })
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
      ),
    );
}

export async function listConversationMemberIds(
  db: Database,
  conversationId: string,
): Promise<string[]> {
  const rows = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId));
  return rows.map((row) => row.userId);
}

export async function unreadConversationCount(db: Database, userId: string): Promise<number> {
  const result = await db.execute<{ count: number }>(sql`
    SELECT count(DISTINCT cm.conversation_id)::int AS count
    FROM conversation_members cm
    WHERE cm.user_id = ${userId}::uuid
      AND EXISTS (
        SELECT 1 FROM conversation_messages m
        WHERE m.conversation_id = cm.conversation_id
          AND m.sender_id <> ${userId}::uuid
          AND m.deleted_at IS NULL
          AND m.seq > cm.last_read_seq
      )
      AND EXISTS (
        SELECT 1
        FROM conversation_members om
        JOIN friendships f ON f.status = 'accepted'
          AND (
            (f.requester_id = ${userId}::uuid AND f.recipient_id = om.user_id)
            OR (f.recipient_id = ${userId}::uuid AND f.requester_id = om.user_id)
          )
        WHERE om.conversation_id = cm.conversation_id
          AND om.user_id <> ${userId}::uuid
      )
  `);
  return Number(result.rows[0]?.count ?? 0);
}
