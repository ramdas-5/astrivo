import { and, desc, eq, gt, inArray, isNull, lt, ne, notInArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  hubMembers,
  messageReactions,
  messageReads,
  messages,
  notifications,
  outboxEvents,
  rooms,
  userBlocks,
  users,
  type Database,
} from '@astrivo/database';
import type { MessageDto, ReactionDto, ReplyPreviewDto } from '@astrivo/contracts';
import { hasPermission } from '@astrivo/permissions';
import { conflict, forbidden, notFound, validation } from '../errors';
import {
  getRoomAccess,
  requireRoomPermission,
  timeoutActive,
  type RoomAccess,
} from '../access';
import { encodeCursor, decodeCursor } from '../cursor';
import { recordAudit } from './audit';

const MENTION_PATTERN = /@([a-zA-Z0-9_][a-zA-Z0-9_.-]{1,31})/g;

function assertSendAllowed(access: RoomAccess): void {
  if (access.room.kind !== 'text') throw conflict('This room does not accept text messages.');
  if (timeoutActive(access.hub)) {
    throw forbidden('You are timed out in this Hub. Try again later.');
  }
}

function truncate(value: string, length = 200): string {
  return value.length > length ? `${value.slice(0, length)}…` : value;
}

interface MessageRowJoined {
  id: string;
  seq: number;
  roomId: string;
  body: string;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
  authorId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorColor: string;
  replyId: string | null;
  replyBody: string | null;
  replyDeletedAt: Date | null;
  replyAuthorName: string | null;
}

function toDto(row: MessageRowJoined, reactions: ReactionDto[]): MessageDto {
  const deleted = Boolean(row.deletedAt);
  const reply: ReplyPreviewDto | null =
    row.replyId && row.replyAuthorName
      ? {
          id: row.replyId,
          authorName: row.replyAuthorName,
          body: row.replyDeletedAt ? '' : truncate(row.replyBody ?? ''),
          deleted: Boolean(row.replyDeletedAt),
        }
      : null;

  return {
    id: row.id,
    seq: Number(row.seq),
    roomId: row.roomId,
    author: {
      id: row.authorId,
      username: row.authorUsername,
      displayName: row.authorDisplayName,
      color: row.authorColor,
    },
    body: deleted ? '' : row.body,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    replyTo: reply,
    reactions,
  };
}

export async function loadMessageDtos(
  db: Database,
  ids: string[],
  viewerId: string,
): Promise<MessageDto[]> {
  if (ids.length === 0) return [];

  const replyMessage = alias(messages, 'reply_message');
  const replyAuthor = alias(users, 'reply_author');

  const rows = await db
    .select({
      id: messages.id,
      seq: messages.seq,
      roomId: messages.roomId,
      body: messages.body,
      createdAt: messages.createdAt,
      editedAt: messages.editedAt,
      deletedAt: messages.deletedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: users.displayName,
      authorColor: users.avatarColor,
      replyId: replyMessage.id,
      replyBody: replyMessage.body,
      replyDeletedAt: replyMessage.deletedAt,
      replyAuthorName: replyAuthor.displayName,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .leftJoin(replyMessage, eq(replyMessage.id, messages.replyToId))
    .leftJoin(replyAuthor, eq(replyAuthor.id, replyMessage.authorId))
    .where(inArray(messages.id, ids));

  const reactionRows = await db
    .select({
      messageId: messageReactions.messageId,
      key: messageReactions.reactionKey,
      count: sql<number>`count(*)::int`,
      mine: sql<boolean>`bool_or(${messageReactions.userId} = ${viewerId})`,
    })
    .from(messageReactions)
    .where(inArray(messageReactions.messageId, ids))
    .groupBy(messageReactions.messageId, messageReactions.reactionKey)
    .orderBy(messageReactions.reactionKey);

  const reactionsByMessage = new Map<string, ReactionDto[]>();
  for (const reaction of reactionRows) {
    const list = reactionsByMessage.get(reaction.messageId) ?? [];
    list.push({ key: reaction.key, count: Number(reaction.count), mine: Boolean(reaction.mine) });
    reactionsByMessage.set(reaction.messageId, list);
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => byId.get(id))
    .filter((row): row is MessageRowJoined => Boolean(row))
    .map((row) => toDto(row, reactionsByMessage.get(row.id) ?? []));
}

export interface CreateMessageParams {
  userId: string;
  roomId: string;
  clientNonce: string;
  body: string;
  replyToId?: string | null;
}

export interface CreateMessageResult {
  message: MessageDto;
  created: boolean;
  outboxId: string | null;
  mentionedUserIds: string[];
}

export async function createRoomMessage(
  db: Database,
  params: CreateMessageParams,
): Promise<CreateMessageResult> {
  const access = await getRoomAccess(db, params.roomId, params.userId);
  requireRoomPermission(access, 'message.send', 'You cannot send messages in this room.');
  assertSendAllowed(access);

  const body = params.body.replace(/\u0000/g, '').trim();
  if (body.length === 0) throw validation('Write a message first.');
  if (body.length > 4000) throw validation('Messages are limited to 4000 characters.');

  if (params.replyToId) {
    const [reply] = await db
      .select({ id: messages.id, roomId: messages.roomId })
      .from(messages)
      .where(eq(messages.id, params.replyToId))
      .limit(1);
    if (!reply || reply.roomId !== params.roomId) {
      throw validation('The message you replied to is no longer available.');
    }
  }

  if (access.room.slowModeSeconds > 0) {
    const [last] = await db
      .select({ createdAt: messages.createdAt })
      .from(messages)
      .where(and(eq(messages.roomId, params.roomId), eq(messages.authorId, params.userId)))
      .orderBy(desc(messages.createdAt))
      .limit(1);
    if (last) {
      const elapsed = Date.now() - last.createdAt.getTime();
      if (elapsed < access.room.slowModeSeconds * 1000) {
        const wait = Math.ceil((access.room.slowModeSeconds * 1000 - elapsed) / 1000);
        throw conflict(`Slow mode is on. Try again in ${wait}s.`);
      }
    }
  }

  const result = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(messages)
      .values({
        roomId: params.roomId,
        authorId: params.userId,
        clientNonce: params.clientNonce,
        body,
        replyToId: params.replyToId ?? null,
      })
      .onConflictDoNothing()
      .returning({ id: messages.id });

    if (inserted.length === 0) {
      const [existing] = await tx
        .select({ id: messages.id })
        .from(messages)
        .where(
          and(
            eq(messages.roomId, params.roomId),
            eq(messages.authorId, params.userId),
            eq(messages.clientNonce, params.clientNonce),
          ),
        )
        .limit(1);
      if (!existing) throw new Error('Idempotent insert failed to resolve');
      return { messageId: existing.id, created: false, outboxId: null, mentions: [] as string[] };
    }

    const message = inserted[0];
    if (!message) throw new Error('Message insert returned no row');

    const [outbox] = await tx
      .insert(outboxEvents)
      .values({
        aggregateType: 'message',
        aggregateId: message.id,
        eventType: 'message:created',
        payload: { messageId: message.id, roomId: params.roomId },
      })
      .returning({ id: outboxEvents.id });

    const mentioned: string[] = [];
    const usernames = [...body.matchAll(MENTION_PATTERN)]
      .map((match) => match[1]?.toLowerCase())
      .filter((value): value is string => Boolean(value))
      .slice(0, 10);

    if (usernames.length > 0) {
      const recipients = await tx
        .select({ id: users.id, displayName: users.displayName })
        .from(hubMembers)
        .innerJoin(users, eq(users.id, hubMembers.userId))
        .where(
          and(
            eq(hubMembers.hubId, access.hub.hub.id),
            eq(hubMembers.membershipStatus, 'active'),
            inArray(users.usernameNormalized, usernames),
            ne(users.id, params.userId),
          ),
        );

      const [room] = await tx
        .select({ name: rooms.name })
        .from(rooms)
        .where(eq(rooms.id, params.roomId))
        .limit(1);

      const [author] = await tx
        .select({ displayName: users.displayName })
        .from(users)
        .where(eq(users.id, params.userId))
        .limit(1);

      for (const recipient of recipients) {
        await tx.insert(notifications).values({
          userId: recipient.id,
          type: 'mention',
          data: {
            hubId: access.hub.hub.id,
            hubName: access.hub.hub.name,
            roomId: params.roomId,
            roomName: room?.name ?? '',
            messageId: message.id,
            authorName: author?.displayName ?? 'A member',
          },
        });
        mentioned.push(recipient.id);
      }
    }

    return {
      messageId: message.id,
      created: true,
      outboxId: outbox?.id ?? null,
      mentions: mentioned,
    };
  });

  const [message] = await loadMessageDtos(db, [result.messageId], params.userId);
  if (!message) throw new Error('Failed to load persisted message');

  return {
    message,
    created: result.created,
    outboxId: result.outboxId,
    mentionedUserIds: result.mentions,
  };
}

export interface ListMessagesParams {
  userId: string;
  roomId: string;
  cursor?: string;
  limit?: number;
  /** Already-resolved access, supplied when the caller checked permission itself. */
  access?: RoomAccess;
}

export async function listRoomMessages(
  db: Database,
  params: ListMessagesParams,
): Promise<{ messages: MessageDto[]; nextCursor: string | null; hasMore: boolean }> {
  const access = params.access ?? (await getRoomAccess(db, params.roomId, params.userId));
  requireRoomPermission(access, 'message.read', "You don't have access to this room.");

  const limit = Math.min(Math.max(params.limit ?? 50, 1), 100);
  let beforeSeq: number | null = null;
  if (params.cursor) {
    beforeSeq = decodeCursor(params.cursor);
    if (beforeSeq === null) throw validation('That message cursor is not valid.');
  }

  const blocked = await db
    .select({ blockedId: userBlocks.blockedId })
    .from(userBlocks)
    .where(eq(userBlocks.blockerId, params.userId));
  const blockedIds = blocked.map((row) => row.blockedId);

  const conditions = [eq(messages.roomId, params.roomId)];
  if (beforeSeq !== null) conditions.push(lt(messages.seq, beforeSeq));
  if (blockedIds.length > 0) conditions.push(notInArray(messages.authorId, blockedIds));

  const replyMessage = alias(messages, 'reply_message');
  const replyAuthor = alias(users, 'reply_author');

  const rows = await db
    .select({
      id: messages.id,
      seq: messages.seq,
      roomId: messages.roomId,
      body: messages.body,
      createdAt: messages.createdAt,
      editedAt: messages.editedAt,
      deletedAt: messages.deletedAt,
      authorId: users.id,
      authorUsername: users.username,
      authorDisplayName: users.displayName,
      authorColor: users.avatarColor,
      replyId: replyMessage.id,
      replyBody: replyMessage.body,
      replyDeletedAt: replyMessage.deletedAt,
      replyAuthorName: replyAuthor.displayName,
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .leftJoin(replyMessage, eq(replyMessage.id, messages.replyToId))
    .leftJoin(replyAuthor, eq(replyAuthor.id, replyMessage.authorId))
    .where(and(...conditions))
    .orderBy(desc(messages.seq))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const ids = page.map((row) => row.id);
  const reactionsRows = ids.length
    ? await db
        .select({
          messageId: messageReactions.messageId,
          key: messageReactions.reactionKey,
          count: sql<number>`count(*)::int`,
          mine: sql<boolean>`bool_or(${messageReactions.userId} = ${params.userId})`,
        })
        .from(messageReactions)
        .where(inArray(messageReactions.messageId, ids))
        .groupBy(messageReactions.messageId, messageReactions.reactionKey)
    : [];

  const reactionsByMessage = new Map<string, ReactionDto[]>();
  for (const reaction of reactionsRows) {
    const list = reactionsByMessage.get(reaction.messageId) ?? [];
    list.push({ key: reaction.key, count: Number(reaction.count), mine: Boolean(reaction.mine) });
    reactionsByMessage.set(reaction.messageId, list);
  }

  const pageMessages = page
    .map((row) => toDto(row, reactionsByMessage.get(row.id) ?? []))
    .reverse();

  const oldest = pageMessages[0];
  return {
    messages: pageMessages,
    hasMore,
    nextCursor: hasMore && oldest ? encodeCursor(oldest.seq) : null,
  };
}

async function loadMessageForAction(db: Database, messageId: string, userId: string) {
  const [row] = await db
    .select({
      id: messages.id,
      roomId: messages.roomId,
      authorId: messages.authorId,
      body: messages.body,
      deletedAt: messages.deletedAt,
    })
    .from(messages)
    .where(eq(messages.id, messageId))
    .limit(1);
  if (!row) throw notFound('That message could not be found.');

  const access = await getRoomAccess(db, row.roomId, userId);
  requireRoomPermission(access, 'message.read');
  return { row, access: access! };
}

export async function editRoomMessage(
  db: Database,
  messageId: string,
  userId: string,
  bodyInput: string,
): Promise<MessageDto> {
  const { row, access } = await loadMessageForAction(db, messageId, userId);
  if (row.deletedAt) throw conflict('That message was deleted.');

  const canManage = hasPermission('message.manage', access.hub.subject, {
    overrides: access.overrides,
  });
  const canEditOwn =
    row.authorId === userId &&
    hasPermission('message.edit_own', access.hub.subject, { overrides: access.overrides });
  if (!canManage && !canEditOwn) throw forbidden('You cannot edit that message.');

  const body = bodyInput.replace(/\u0000/g, '').trim();
  if (body.length === 0) throw validation('Write a message first.');

  await db.transaction(async (tx) => {
    await tx
      .update(messages)
      .set({ body, editedAt: new Date() })
      .where(eq(messages.id, messageId));
    await tx.insert(outboxEvents).values({
      aggregateType: 'message',
      aggregateId: messageId,
      eventType: 'message:updated',
      payload: { messageId, roomId: row.roomId },
    });
  });

  const [dto] = await loadMessageDtos(db, [messageId], userId);
  if (!dto) throw new Error('Failed to load updated message');
  return dto;
}

export async function deleteRoomMessage(
  db: Database,
  messageId: string,
  userId: string,
): Promise<MessageDto> {
  const { row, access } = await loadMessageForAction(db, messageId, userId);

  const canManage = hasPermission('message.manage', access.hub.subject, {
    overrides: access.overrides,
  });
  const canDeleteOwn =
    row.authorId === userId &&
    hasPermission('message.delete_own', access.hub.subject, { overrides: access.overrides });
  if (!canManage && !canDeleteOwn) throw forbidden('You cannot delete that message.');

  await db.transaction(async (tx) => {
    await tx
      .update(messages)
      .set({ deletedAt: new Date(), body: '' })
      .where(eq(messages.id, messageId));
    await tx.insert(outboxEvents).values({
      aggregateType: 'message',
      aggregateId: messageId,
      eventType: 'message:deleted',
      payload: { messageId, roomId: row.roomId },
    });
  });

  await recordAudit(db, {
    actorId: userId,
    hubId: access.hub.hub.id,
    action: 'message.delete',
    targetType: 'message',
    targetId: messageId,
    metadata: { roomId: row.roomId, moderation: canManage && row.authorId !== userId },
  });

  const [dto] = await loadMessageDtos(db, [messageId], userId);
  if (!dto) throw new Error('Failed to load deleted message');
  return dto;
}

export async function setMessageReaction(
  db: Database,
  messageId: string,
  userId: string,
  key: string,
  enabled: boolean,
): Promise<MessageDto> {
  const { row, access } = await loadMessageForAction(db, messageId, userId);
  requireRoomPermission(access, 'message.react', 'You cannot react in this room.');
  if (row.deletedAt) throw conflict('That message was deleted.');

  const reactionKey = key.trim().slice(0, 32);
  if (!reactionKey) throw validation('Choose a reaction.');

  if (enabled) {
    await db
      .insert(messageReactions)
      .values({ messageId, userId, reactionKey })
      .onConflictDoNothing();
  } else {
    await db
      .delete(messageReactions)
      .where(
        and(
          eq(messageReactions.messageId, messageId),
          eq(messageReactions.userId, userId),
          eq(messageReactions.reactionKey, reactionKey),
        ),
      );
  }

  const [dto] = await loadMessageDtos(db, [messageId], userId);
  if (!dto) throw new Error('Failed to load reaction state');
  return dto;
}

export async function markRoomRead(
  db: Database,
  roomId: string,
  userId: string,
  messageSeq: number,
): Promise<void> {
  const access = await getRoomAccess(db, roomId, userId);
  requireRoomPermission(access, 'message.read');

  await db
    .insert(messageReads)
    .values({ userId, roomId, lastReadSeq: messageSeq, readAt: new Date() })
    .onConflictDoUpdate({
      target: [messageReads.userId, messageReads.roomId],
      set: {
        lastReadSeq: sql`greatest(${messageReads.lastReadSeq}, ${messageSeq})`,
        readAt: new Date(),
      },
    });
}

export async function markOutboxPublished(db: Database, id: string): Promise<void> {
  await db.update(outboxEvents).set({ publishedAt: new Date() }).where(eq(outboxEvents.id, id));
}

export async function unpublishedOutbox(db: Database, limit = 20) {
  return db
    .select({
      id: outboxEvents.id,
      eventType: outboxEvents.eventType,
      aggregateId: outboxEvents.aggregateId,
      payload: outboxEvents.payload,
      createdAt: outboxEvents.createdAt,
    })
    .from(outboxEvents)
    .where(isNull(outboxEvents.publishedAt))
    .orderBy(outboxEvents.createdAt)
    .limit(limit);
}

export async function latestSeqForRoom(db: Database, roomId: string): Promise<number> {
  const [row] = await db
    .select({ seq: sql<number>`coalesce(max(${messages.seq}), 0)::bigint` })
    .from(messages)
    .where(eq(messages.roomId, roomId));
  return Number(row?.seq ?? 0);
}

export async function countUnread(db: Database, roomId: string, userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .leftJoin(
      messageReads,
      and(eq(messageReads.roomId, messages.roomId), eq(messageReads.userId, userId)),
    )
    .where(
      and(
        eq(messages.roomId, roomId),
        ne(messages.authorId, userId),
        isNull(messages.deletedAt),
        gt(messages.seq, sql`coalesce(${messageReads.lastReadSeq}, 0)`),
      ),
    );
  return Number(row?.count ?? 0);
}
