import { and, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  conversationMembers,
  conversationMessages,
  conversations,
  hubMembers,
  notifications,
  outboxEvents,
  userPreferences,
  users,
  type Database,
} from '@astrivo/database';
import type {
  AuthorDto,
  ConversationMessageDto,
  ConversationSummaryDto,
} from '@astrivo/contracts';
import { conflict, forbidden, notFound, validation } from '../errors';
import { decodeCursor, encodeCursor } from '../cursor';
import { isBlockedEitherWay } from './users';

const MAX_GROUP_MEMBERS = 10;

async function shareHub(db: Database, a: string, b: string): Promise<boolean> {
  const rows = await db
    .select({ hubId: hubMembers.hubId })
    .from(hubMembers)
    .where(and(inArray(hubMembers.userId, [a, b]), eq(hubMembers.membershipStatus, 'active')))
    .groupBy(hubMembers.hubId)
    .having(sql`count(distinct ${hubMembers.userId}) = 2`)
    .limit(1);
  return rows.length > 0;
}

async function conversationMemberIds(db: Database, conversationId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(eq(conversationMembers.conversationId, conversationId));
  return rows.map((row) => row.userId);
}

async function assertConversationMember(
  db: Database,
  conversationId: string,
  userId: string,
): Promise<void> {
  const [row] = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
      ),
    )
    .limit(1);
  if (!row) throw notFound('That conversation could not be found.');
}

export interface CreateConversationInput {
  memberIds: string[];
  title?: string;
}

export async function createConversation(
  db: Database,
  creatorId: string,
  input: CreateConversationInput,
): Promise<{ id: string; kind: 'dm' | 'group' }> {
  const unique = [...new Set(input.memberIds.filter((id) => id !== creatorId))];
  if (unique.length === 0) throw validation('Choose at least one person.');
  if (unique.length > MAX_GROUP_MEMBERS - 1) {
    throw validation(`Group conversations support up to ${MAX_GROUP_MEMBERS} people.`);
  }

  const participants = await db
    .select({
      id: users.id,
      displayName: users.displayName,
      dmPrivacy: userPreferences.dmPrivacy,
    })
    .from(users)
    .leftJoin(userPreferences, eq(userPreferences.userId, users.id))
    .where(and(inArray(users.id, unique), isNull(users.deletedAt), eq(users.status, 'active')));

  if (participants.length !== unique.length) {
    throw notFound('One or more people are not available.');
  }

  const total = unique.length + 1;
  const kind: 'dm' | 'group' = total === 2 ? 'dm' : 'group';
  const other = unique[0];
  if (!other) throw validation('Choose at least one person.');

  for (const participant of participants) {
    if (await isBlockedEitherWay(db, creatorId, participant.id)) {
      throw forbidden('You cannot start a conversation with this person.');
    }
    if (kind === 'dm') {
      const privacy = participant.dmPrivacy ?? 'shared_hubs';
      if (privacy === 'nobody') {
        throw forbidden('This person is not accepting direct messages.');
      }
      if (privacy === 'shared_hubs' && !(await shareHub(db, creatorId, participant.id))) {
        throw forbidden('You can only message this person if you share a Hub.');
      }
    }
  }

  if (kind === 'dm') {
    const me = alias(conversationMembers, 'me');
    const them = alias(conversationMembers, 'them');
    const [existing] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .innerJoin(me, and(eq(me.conversationId, conversations.id), eq(me.userId, creatorId)))
      .innerJoin(them, and(eq(them.conversationId, conversations.id), eq(them.userId, other)))
      .where(eq(conversations.kind, 'dm'))
      .limit(1);
    if (existing) return { id: existing.id, kind: 'dm' };
  }

  const [creator] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, creatorId))
    .limit(1);

  const conversationId = await db.transaction(async (tx) => {
    const [conversation] = await tx
      .insert(conversations)
      .values({
        kind,
        title: kind === 'group' ? input.title?.trim() || null : null,
        createdBy: creatorId,
      })
      .returning({ id: conversations.id });
    if (!conversation) throw new Error('Failed to create conversation');

    await tx.insert(conversationMembers).values([
      { conversationId: conversation.id, userId: creatorId },
      ...unique.map((userId) => ({ conversationId: conversation.id, userId })),
    ]);

    for (const participant of participants) {
      await tx.insert(notifications).values({
        userId: participant.id,
        type: 'dm',
        data: {
          conversationId: conversation.id,
          senderName: creator?.displayName ?? 'A member',
          text:
            kind === 'dm'
              ? 'started a conversation with you'
              : 'added you to a group conversation',
        },
      });
    }

    return conversation.id;
  });

  return { id: conversationId, kind };
}

interface MemberRow {
  conversationId: string;
  id: string;
  username: string;
  displayName: string;
  color: string;
}

async function loadMembers(db: Database, ids: string[]): Promise<Map<string, AuthorDto[]>> {
  if (ids.length === 0) return new Map();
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
    .where(inArray(conversationMembers.conversationId, ids));

  const map = new Map<string, AuthorDto[]>();
  for (const row of rows) {
    const list = map.get(row.conversationId) ?? [];
    list.push({
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      color: row.color,
    });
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
      kind: conversations.kind,
      title: conversations.title,
      lastMessageAt: conversations.lastMessageAt,
      lastReadSeq: conversationMembers.lastReadSeq,
      lastBody: sql<string | null>`(
        select m.body from ${conversationMessages} m
        where m.conversation_id = ${conversations.id} and m.deleted_at is null
        order by m.seq desc limit 1
      )`,
      unread: sql<number>`(
        select count(*)::int from ${conversationMessages} m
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

  return base.map((row) => {
    const people = members.get(row.id) ?? [];
    const others = people.filter((person) => person.id !== userId);
    const title =
      row.kind === 'group'
        ? row.title ?? (others.map((person) => person.displayName).join(', ') || 'Group conversation')
        : others[0]?.displayName ?? 'Direct message';

    return {
      id: row.id,
      kind: row.kind,
      title,
      members: people,
      lastMessageAt: row.lastMessageAt?.toISOString() ?? null,
      lastMessagePreview: row.lastBody ? row.lastBody.slice(0, 120) : null,
      unreadCount: Number(row.unread ?? 0),
    };
  });
}

export async function getConversation(db: Database, conversationId: string, userId: string) {
  await assertConversationMember(db, conversationId, userId);

  const [conversation] = await db
    .select({
      id: conversations.id,
      kind: conversations.kind,
      title: conversations.title,
      createdBy: conversations.createdBy,
      lastMessageAt: conversations.lastMessageAt,
    })
    .from(conversations)
    .where(eq(conversations.id, conversationId))
    .limit(1);
  if (!conversation) throw notFound('That conversation could not be found.');

  const members = (await loadMembers(db, [conversationId])).get(conversationId) ?? [];
  return { ...conversation, members };
}

export async function listConversationMessages(
  db: Database,
  conversationId: string,
  userId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<{ messages: ConversationMessageDto[]; nextCursor: string | null; hasMore: boolean }> {
  await assertConversationMember(db, conversationId, userId);
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);

  let before: number | null = null;
  if (options.cursor) {
    before = decodeCursor(options.cursor);
    if (before === null) throw validation('That message cursor is not valid.');
  }

  const conditions = [eq(conversationMessages.conversationId, conversationId)];
  if (before !== null) conditions.push(sql`${conversationMessages.seq} < ${before}`);

  const rows = await db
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

  const messages: ConversationMessageDto[] = page.map((row) => ({
    id: row.id,
    seq: Number(row.seq),
    conversationId: row.conversationId,
    author: {
      id: row.authorId,
      username: row.authorUsername,
      displayName: row.authorDisplayName,
      color: row.authorColor,
    },
    body: row.deletedAt ? '' : row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  }));

  const oldest = messages[0];
  return {
    messages,
    hasMore,
    nextCursor: hasMore && oldest ? encodeCursor(oldest.seq) : null,
  };
}

export interface SendDmInput {
  conversationId: string;
  senderId: string;
  clientNonce: string;
  body: string;
}

export async function sendConversationMessage(
  db: Database,
  input: SendDmInput,
): Promise<{
  message: ConversationMessageDto;
  created: boolean;
  outboxId: string | null;
  recipientIds: string[];
}> {
  await assertConversationMember(db, input.conversationId, input.senderId);

  const recipients = (await conversationMemberIds(db, input.conversationId)).filter(
    (id) => id !== input.senderId,
  );
  for (const recipient of recipients) {
    if (await isBlockedEitherWay(db, input.senderId, recipient)) {
      throw forbidden('You cannot send messages in this conversation.');
    }
  }

  const body = input.body.replace(/\u0000/g, '').trim();
  if (body.length === 0) throw validation('Write a message first.');
  if (body.length > 4000) throw validation('Messages are limited to 4000 characters.');

  const [sender] = await db
    .select({ displayName: users.displayName })
    .from(users)
    .where(eq(users.id, input.senderId))
    .limit(1);

  const result = await db.transaction(async (tx) => {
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
      return { id: existing.id, created: false, outboxId: null as string | null };
    }

    const message = inserted[0];
    if (!message) throw new Error('DM insert returned no row');

    await tx
      .update(conversations)
      .set({ lastMessageAt: new Date() })
      .where(eq(conversations.id, input.conversationId));

    const [outbox] = await tx
      .insert(outboxEvents)
      .values({
        aggregateType: 'conversation',
        aggregateId: input.conversationId,
        eventType: 'dm:created',
        payload: {
          conversationId: input.conversationId,
          messageId: message.id,
          senderId: input.senderId,
        },
      })
      .returning({ id: outboxEvents.id });

    for (const recipient of recipients) {
      await tx.insert(notifications).values({
        userId: recipient,
        type: 'dm',
        data: {
          conversationId: input.conversationId,
          senderName: sender?.displayName ?? 'A member',
          text: 'sent you a message',
        },
      });
    }

    return { id: message.id, created: true, outboxId: outbox?.id ?? null };
  });

  const [row] = await db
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
    .where(eq(conversationMessages.id, result.id))
    .limit(1);
  if (!row) throw new Error('Failed to load persisted DM');

  return {
    message: {
      id: row.id,
      seq: Number(row.seq),
      conversationId: row.conversationId,
      author: {
        id: row.authorId,
        username: row.authorUsername,
        displayName: row.authorDisplayName,
        color: row.authorColor,
      },
      body: row.deletedAt ? '' : row.body,
      createdAt: row.createdAt.toISOString(),
      editedAt: row.editedAt?.toISOString() ?? null,
      deletedAt: row.deletedAt?.toISOString() ?? null,
    },
    created: result.created,
    outboxId: result.outboxId,
    recipientIds: recipients,
  };
}

/** Loads one persisted DM for post-commit broadcast by the realtime gateway. */
export async function loadConversationMessageDto(
  db: Database,
  messageId: string,
): Promise<ConversationMessageDto | null> {
  const [row] = await db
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
    body: row.deletedAt ? '' : row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

export async function markConversationRead(
  db: Database,
  conversationId: string,
  userId: string,
  seq: number,
): Promise<void> {
  await assertConversationMember(db, conversationId, userId);
  await db
    .update(conversationMembers)
    .set({ lastReadSeq: sql`greatest(${conversationMembers.lastReadSeq}, ${seq})` })
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
      ),
    );
}

export async function unreadConversationCount(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(
      and(
        eq(conversationMembers.userId, userId),
        gt(
          sql`(select coalesce(max(m.seq),0) from conversation_messages m where m.conversation_id = ${conversations.id} and m.sender_id <> ${userId})`,
          conversationMembers.lastReadSeq,
        ),
      ),
    );
  return Number(row?.count ?? 0);
}
