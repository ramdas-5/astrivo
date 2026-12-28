import { and, desc, eq, gt, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import {
  messageReads,
  messages,
  outboxEvents,
  users,
  type Database,
} from '@astrivo/database';
import type { MessageDto } from '@astrivo/contracts';
import { hasPermission } from '@astrivo/permissions';
import { conflict, forbidden, notFound, validation } from '../errors';
import {
  getRoomAccess,
  requireRoomPermission,
  type RoomAccess,
} from '../access';
import { encodeCursor, decodeCursor } from '../cursor';
import { recordAudit } from './audit';

function assertSendAllowed(access: RoomAccess): void {
  if (access.room.kind !== 'text') throw conflict('This room does not accept text messages.');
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
}

function toDto(row: MessageRowJoined): MessageDto {
  const deleted = Boolean(row.deletedAt);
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
  };
}

export async function loadMessageDtos(db: Database, ids: string[]): Promise<MessageDto[]> {
  if (ids.length === 0) return [];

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
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .where(inArray(messages.id, ids));

  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => byId.get(id))
    .filter((row): row is MessageRowJoined => Boolean(row))
    .map(toDto);
}

export interface CreateMessageParams {
  userId: string;
  roomId: string;
  clientNonce: string;
  body: string;
}

export interface CreateMessageResult {
  message: MessageDto;
  created: boolean;
  outboxId: string | null;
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
      return { messageId: existing.id, created: false, outboxId: null };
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

    return { messageId: message.id, created: true, outboxId: outbox?.id ?? null };
  });

  const [message] = await loadMessageDtos(db, [result.messageId]);
  if (!message) throw new Error('Failed to load persisted message');

  return {
    message,
    created: result.created,
    outboxId: result.outboxId,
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

  const conditions = [eq(messages.roomId, params.roomId)];
  if (beforeSeq !== null) conditions.push(lt(messages.seq, beforeSeq));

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
    })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .where(and(...conditions))
    .orderBy(desc(messages.seq))
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);
  const pageMessages = page.map(toDto).reverse();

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

  const [dto] = await loadMessageDtos(db, [messageId]);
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

  const [dto] = await loadMessageDtos(db, [messageId]);
  if (!dto) throw new Error('Failed to load deleted message');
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
