import { and, desc, eq, gt, inArray, isNull, lt, ne, sql } from 'drizzle-orm';
import {
  messageReads,
  messages,
  outboxEvents,
  users,
  type Database,
} from '@astrivo/database';
import type { AttachmentDto, MessageDto } from '@astrivo/contracts';
import { hasPermission } from '@astrivo/permissions';
import { conflict, forbidden, notFound, validation } from '../errors';
import {
  getRoomAccess,
  requireRoomPermission,
  type RoomAccess,
} from '../access';
import { encodeCursor, decodeCursor } from '../cursor';
import { recordAudit } from './audit';
import { asExecutor } from '../db';
import {
  claimHubMessageAttachments,
  loadAttachmentsForHubMessages,
  normalizeAttachmentIds,
} from './attachments';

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

function toDto(row: MessageRowJoined, attachments: AttachmentDto[] = []): MessageDto {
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
    attachments: deleted ? [] : attachments,
    createdAt: row.createdAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
  };
}

/** Raw SQL variant of the joined message row (pg returns snake_case columns). */
type RawMessageJoinRow = {
  id: string;
  seq: string | number;
  room_id: string;
  body: string;
  created_at: Date | string;
  edited_at: Date | string | null;
  deleted_at: Date | string | null;
  author_id: string;
  author_username: string;
  author_display_name: string;
  author_color: string;
};

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toIsoOrNull(value: Date | string | null): string | null {
  return value == null ? null : toIso(value);
}

function rawRowToDto(row: RawMessageJoinRow, attachments: AttachmentDto[] = []): MessageDto {
  const deleted = Boolean(row.deleted_at);
  return {
    id: row.id,
    seq: Number(row.seq),
    roomId: row.room_id,
    author: {
      id: row.author_id,
      username: row.author_username,
      displayName: row.author_display_name,
      color: row.author_color,
    },
    body: deleted ? '' : row.body,
    attachments: deleted ? [] : attachments,
    createdAt: toIso(row.created_at),
    editedAt: toIsoOrNull(row.edited_at),
    deletedAt: toIsoOrNull(row.deleted_at),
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

  const attachmentMap = await loadAttachmentsForHubMessages(db, ids);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => byId.get(id))
    .filter((row): row is MessageRowJoined => Boolean(row))
    .map((row) => toDto(row, attachmentMap.get(row.id) ?? []));
}

export interface CreateMessageParams {
  userId: string;
  roomId: string;
  clientNonce: string;
  body: string;
  attachmentIds?: string[];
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
  const attachmentIds = normalizeAttachmentIds(params.attachmentIds);
  if (body.length === 0 && attachmentIds.length === 0) {
    throw validation('Write a message or attach a file first.');
  }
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

  // Persist the message, its outbox event and the joined author row in one
  // statement (one round trip instead of a multi-statement transaction plus a
  // follow-up SELECT). ON CONFLICT keeps retries idempotent.
  type CreateMessageRow = RawMessageJoinRow & {
    created: boolean;
    outbox_id: string | null;
  };

  const result = await db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const created = await tx.execute<CreateMessageRow>(sql`
      WITH inserted AS (
        INSERT INTO messages (room_id, author_id, client_nonce, body)
        VALUES (
          ${params.roomId}::uuid,
          ${params.userId}::uuid,
          ${params.clientNonce},
          ${body}
        )
        ON CONFLICT (room_id, author_id, client_nonce) DO NOTHING
        RETURNING id, seq, room_id, body, created_at, edited_at, deleted_at, author_id
      ),
      outbox AS (
        INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload)
        SELECT
          'message',
          id,
          'message:created',
          jsonb_build_object('messageId', id, 'roomId', ${params.roomId}::uuid)
        FROM inserted
        RETURNING id
      ),
      resolved AS (
        -- Read the RETURNING payload directly: a base-table scan in the same
        -- statement uses the pre-insert snapshot and cannot see the new row.
        SELECT id, seq, room_id, body, created_at, edited_at, deleted_at, author_id, true AS created
        FROM inserted
        UNION ALL
        SELECT m.id, m.seq, m.room_id, m.body, m.created_at, m.edited_at, m.deleted_at, m.author_id, false AS created
        FROM messages m
        WHERE m.room_id = ${params.roomId}::uuid
          AND m.author_id = ${params.userId}::uuid
          AND m.client_nonce = ${params.clientNonce}
          AND NOT EXISTS (SELECT 1 FROM inserted)
        LIMIT 1
      )
      SELECT
        resolved.id,
        resolved.seq,
        resolved.room_id,
        resolved.body,
        resolved.created_at,
        resolved.edited_at,
        resolved.deleted_at,
        resolved.author_id,
        u.username AS author_username,
        u.display_name AS author_display_name,
        u.avatar_color AS author_color,
        resolved.created,
        (SELECT id FROM outbox) AS outbox_id
      FROM resolved
      JOIN users u ON u.id = resolved.author_id
    `);

    const insertedRow = created.rows[0];
    if (insertedRow) {
      if (attachmentIds.length > 0) {
        await claimHubMessageAttachments(executor, params.userId, attachmentIds, insertedRow.id);
      }
      return {
        row: insertedRow,
        created: Boolean(insertedRow.created),
        outboxId: insertedRow.outbox_id ?? null,
      };
    }

    // A concurrently committed duplicate can be invisible to the statement
    // snapshot above; re-read it in a fresh statement.
    const existing = await tx.execute<RawMessageJoinRow>(sql`
      SELECT
        m.id,
        m.seq,
        m.room_id,
        m.body,
        m.created_at,
        m.edited_at,
        m.deleted_at,
        m.author_id,
        u.username AS author_username,
        u.display_name AS author_display_name,
        u.avatar_color AS author_color
      FROM messages m
      JOIN users u ON u.id = m.author_id
      WHERE m.room_id = ${params.roomId}::uuid
        AND m.author_id = ${params.userId}::uuid
        AND m.client_nonce = ${params.clientNonce}
      LIMIT 1
    `);
    const existingRow = existing.rows[0];
    if (!existingRow) throw new Error('Idempotent insert failed to resolve');
    if (attachmentIds.length > 0) {
      await claimHubMessageAttachments(executor, params.userId, attachmentIds, existingRow.id);
    }
    return { row: existingRow, created: false, outboxId: null };
  });

  const attachmentMap = await loadAttachmentsForHubMessages(db, [result.row.id]);
  return {
    message: rawRowToDto(result.row, attachmentMap.get(result.row.id) ?? []),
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
  const attachmentMap = await loadAttachmentsForHubMessages(
    db,
    page.map((row) => row.id),
  );
  const pageMessages = page
    .map((row) => toDto(row, attachmentMap.get(row.id) ?? []))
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

  const result = await db.execute<RawMessageJoinRow>(sql`
    WITH updated AS (
      UPDATE messages
      SET body = ${body}, edited_at = now()
      WHERE id = ${messageId}::uuid
      RETURNING id, seq, room_id, body, created_at, edited_at, deleted_at, author_id
    ),
    outbox AS (
      INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload)
      SELECT
        'message',
        id,
        'message:updated',
        jsonb_build_object('messageId', id, 'roomId', ${row.roomId}::uuid)
      FROM updated
      RETURNING id
    )
    SELECT
      updated.id,
      updated.seq,
      updated.room_id,
      updated.body,
      updated.created_at,
      updated.edited_at,
      updated.deleted_at,
      updated.author_id,
      u.username AS author_username,
      u.display_name AS author_display_name,
      u.avatar_color AS author_color
    FROM updated
    JOIN users u ON u.id = updated.author_id
  `);

  const edited = result.rows[0];
  if (!edited) throw new Error('Failed to load updated message');
  const attachmentMap = await loadAttachmentsForHubMessages(db, [edited.id]);
  return rawRowToDto(edited, attachmentMap.get(edited.id) ?? []);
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

  const auditMetadata = JSON.stringify({
    roomId: row.roomId,
    moderation: canManage && row.authorId !== userId,
  });

  const result = await db.execute<RawMessageJoinRow>(sql`
    WITH updated AS (
      UPDATE messages
      SET deleted_at = now(), body = ''
      WHERE id = ${messageId}::uuid
      RETURNING id, seq, room_id, body, created_at, edited_at, deleted_at, author_id
    ),
    outbox AS (
      INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload)
      SELECT
        'message',
        id,
        'message:deleted',
        jsonb_build_object('messageId', id, 'roomId', room_id)
      FROM updated
      RETURNING id
    ),
    audit AS (
      INSERT INTO audit_logs (actor_id, hub_id, action, target_type, target_id, metadata)
      SELECT
        ${userId}::uuid,
        ${access.hub.hub.id}::uuid,
        'message.delete',
        'message',
        ${messageId},
        ${auditMetadata}::jsonb
      FROM updated
    )
    SELECT
      updated.id,
      updated.seq,
      updated.room_id,
      updated.body,
      updated.created_at,
      updated.edited_at,
      updated.deleted_at,
      updated.author_id,
      u.username AS author_username,
      u.display_name AS author_display_name,
      u.avatar_color AS author_color
    FROM updated
    JOIN users u ON u.id = updated.author_id
  `);

  const deleted = result.rows[0];
  if (!deleted) throw new Error('Failed to load deleted message');
  return rawRowToDto(deleted, []);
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
