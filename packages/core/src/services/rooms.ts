import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import {
  categories,
  hubMembers,
  messageReads,
  messages,
  roomPermissionOverrides,
  rooms,
  type Database,
} from '@astrivo/database';
import type { CategoryDto, RoomDto } from '@astrivo/contracts';
import { hasPermission, type Permission, type RoomOverride } from '@astrivo/permissions';
import { conflict, forbidden, notFound } from '../errors';
import {
  getHubAccess,
  getRoomAccess,
  requireHubAccess,
  requireRoomPermission,
  type HubAccess,
} from '../access';
import { recordAudit } from './audit';

export interface CreateRoomInput {
  name: string;
  kind: 'text' | 'voice';
  categoryId?: string | null;
  topic?: string;
}

export interface UpdateRoomInput {
  name?: string;
  topic?: string | null;
  categoryId?: string | null;
  sortIndex?: number;
}

const toRoomDto = (row: {
  id: string;
  hubId: string;
  categoryId: string | null;
  kind: 'text' | 'voice';
  name: string;
  topic: string | null;
  sortIndex: number;
}, unreadCount = 0): RoomDto => ({
  id: row.id,
  hubId: row.hubId,
  categoryId: row.categoryId,
  kind: row.kind,
  name: row.name,
  topic: row.topic,
  sortIndex: row.sortIndex,
  unreadCount,
});

type NavigationRoomRow = {
  id: string;
  hub_id: string;
  category_id: string | null;
  kind: string;
  name: string;
  topic: string | null;
  sort_index: number;
  overrides: RoomOverride[] | null;
};

export async function getRoomNavigation(
  db: Database,
  hubId: string,
  userId: string,
  accessInput?: HubAccess | null,
): Promise<{ categories: CategoryDto[]; canManageRooms: boolean; defaultTextRoomId: string | null }> {
  const access = accessInput ?? (await getHubAccess(db, hubId, userId));
  requireHubAccess(access, 'hub.view');

  // All three reads are independent of each other: one round trip instead of
  // the previous four sequential queries. Overrides are aggregated onto each
  // room and unread counts are scoped by the Hub join.
  const [roomResult, categoryRows, unreadRows] = await Promise.all([
    db.execute<NavigationRoomRow>(sql`
      SELECT
        r.id,
        r.hub_id,
        r.category_id,
        r.kind::text AS kind,
        r.name,
        r.topic,
        r.sort_index,
        COALESCE((
          SELECT json_agg(
            json_build_object(
              'subjectType', o.subject_type::text,
              'subjectId', o.subject_id,
              'permission', o.permission_key,
              'effect', o.effect::text
            )
          )
          FROM room_permission_overrides o
          WHERE o.room_id = r.id
        ), '[]'::json) AS overrides
      FROM rooms r
      WHERE r.hub_id = ${hubId} AND r.archived_at IS NULL
      ORDER BY r.sort_index, r.name
    `),
    db
      .select({ id: categories.id, name: categories.name, sortIndex: categories.sortIndex })
      .from(categories)
      .where(eq(categories.hubId, hubId))
      .orderBy(categories.sortIndex, categories.name),
    db
      .select({
        roomId: messages.roomId,
        unread: sql<number>`count(*)::int`,
      })
      .from(messages)
      .innerJoin(rooms, eq(rooms.id, messages.roomId))
      .leftJoin(
        messageReads,
        and(eq(messageReads.roomId, messages.roomId), eq(messageReads.userId, userId)),
      )
      .where(
        and(
          eq(rooms.hubId, hubId),
          isNull(rooms.archivedAt),
          ne(messages.authorId, userId),
          isNull(messages.deletedAt),
          sql`${messages.seq} > coalesce(${messageReads.lastReadSeq}, 0)`,
        ),
      )
      .groupBy(messages.roomId),
  ]);

  const visibleRooms = roomResult.rows
    .filter((room) =>
      hasPermission('room.view', access.subject, { overrides: room.overrides ?? [] }),
    )
    .map(
      (room): RoomDto => ({
        id: room.id,
        hubId: room.hub_id,
        categoryId: room.category_id,
        kind: room.kind === 'voice' ? 'voice' : 'text',
        name: room.name,
        topic: room.topic,
        sortIndex: Number(room.sort_index),
        unreadCount: 0,
      }),
    );

  const unreadByRoom = new Map(unreadRows.map((row) => [row.roomId, Number(row.unread ?? 0)]));

  const withUnread = visibleRooms.map((room) => ({
    ...room,
    unreadCount: unreadByRoom.get(room.id) ?? 0,
  }));

  const grouped: CategoryDto[] = categoryRows.map((category) => ({
    id: category.id,
    name: category.name,
    sortIndex: category.sortIndex,
    rooms: withUnread.filter((room) => room.categoryId === category.id),
  }));

  const uncategorised = withUnread.filter((room) => !room.categoryId);
  if (uncategorised.length > 0) {
    grouped.push({ id: 'uncategorised', name: 'Uncategorised', sortIndex: 9999, rooms: uncategorised });
  }

  const defaultTextRoomId = withUnread.find((room) => room.kind === 'text')?.id ?? null;

  return {
    categories: grouped,
    canManageRooms: hasPermission('room.create', access.subject),
    defaultTextRoomId,
  };
}

export async function createRoom(
  db: Database,
  hubId: string,
  userId: string,
  input: CreateRoomInput,
): Promise<RoomDto> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'room.create');

  if (input.categoryId) {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, input.categoryId), eq(categories.hubId, hubId)))
      .limit(1);
    if (!category) throw notFound('That category does not belong to this Hub.');
  }

  const [max] = await db
    .select({ value: sql<number>`coalesce(max(${rooms.sortIndex}), 0)::int` })
    .from(rooms)
    .where(eq(rooms.hubId, hubId));

  const [room] = await db
    .insert(rooms)
    .values({
      hubId,
      categoryId: input.categoryId ?? null,
      kind: input.kind,
      name: input.name.trim(),
      topic: input.topic?.trim() || null,
      sortIndex: Number(max?.value ?? 0) + 1,
    })
    .returning({
      id: rooms.id,
      hubId: rooms.hubId,
      categoryId: rooms.categoryId,
      kind: rooms.kind,
      name: rooms.name,
      topic: rooms.topic,
      sortIndex: rooms.sortIndex,
    });
  if (!room) throw new Error('Failed to create room');

  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'room.create',
    targetType: 'room',
    targetId: room.id,
    metadata: { kind: room.kind },
  });

  return toRoomDto(room);
}

export async function createCategory(
  db: Database,
  hubId: string,
  userId: string,
  name: string,
): Promise<{ id: string; name: string }> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'room.create');

  const [max] = await db
    .select({ value: sql<number>`coalesce(max(${categories.sortIndex}), 0)::int` })
    .from(categories)
    .where(eq(categories.hubId, hubId));

  const [category] = await db
    .insert(categories)
    .values({ hubId, name: name.trim(), sortIndex: Number(max?.value ?? 0) + 1 })
    .returning({ id: categories.id, name: categories.name });
  if (!category) throw new Error('Failed to create category');

  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'category.create',
    targetType: 'category',
    targetId: category.id,
  });
  return category;
}

async function loadManageableRoom(db: Database, roomId: string, userId: string, permission: Permission) {
  const access = await getRoomAccess(db, roomId, userId);
  requireRoomPermission(access, permission);
  return access;
}

export async function updateRoom(
  db: Database,
  roomId: string,
  userId: string,
  input: UpdateRoomInput,
): Promise<RoomDto> {
  const access = await loadManageableRoom(db, roomId, userId, 'room.manage');

  if (input.categoryId) {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, input.categoryId), eq(categories.hubId, access.room.hubId)))
      .limit(1);
    if (!category) throw notFound('That category does not belong to this Hub.');
  }

  const values: Record<string, unknown> = {};
  if (input.name !== undefined) values.name = input.name.trim();
  if (input.topic !== undefined) values.topic = input.topic?.trim() || null;
  if (input.categoryId !== undefined) values.categoryId = input.categoryId;
  if (input.sortIndex !== undefined) values.sortIndex = input.sortIndex;

  const [room] = await db
    .update(rooms)
    .set(values)
    .where(eq(rooms.id, roomId))
    .returning({
      id: rooms.id,
      hubId: rooms.hubId,
      categoryId: rooms.categoryId,
      kind: rooms.kind,
      name: rooms.name,
      topic: rooms.topic,
      sortIndex: rooms.sortIndex,
    });
  if (!room) throw notFound('That room could not be found.');

  await recordAudit(db, {
    actorId: userId,
    hubId: access.room.hubId,
    action: 'room.update',
    targetType: 'room',
    targetId: roomId,
    metadata: { fields: Object.keys(values) },
  });

  return toRoomDto(room);
}

export async function deleteRoom(db: Database, roomId: string, userId: string): Promise<void> {
  const access = await loadManageableRoom(db, roomId, userId, 'room.delete');
  if (access.room.kind === 'text') {
    const [lastText] = await db
      .select({ id: rooms.id })
      .from(rooms)
      .where(
        and(
          eq(rooms.hubId, access.room.hubId),
          eq(rooms.kind, 'text'),
          isNull(rooms.archivedAt),
          ne(rooms.id, roomId),
        ),
      )
      .limit(1);
    if (!lastText) throw conflict('A Hub needs at least one text room.');
  }

  await db.update(rooms).set({ archivedAt: new Date() }).where(eq(rooms.id, roomId));
  await recordAudit(db, {
    actorId: userId,
    hubId: access.room.hubId,
    action: 'room.delete',
    targetType: 'room',
    targetId: roomId,
    metadata: { softDeleted: true },
  });
}

export interface RoomOverrideInput {
  subjectType: 'role' | 'user';
  subjectId: string;
  permission: string;
  effect: 'allow' | 'deny';
}

export async function setRoomOverrides(
  db: Database,
  roomId: string,
  userId: string,
  overrides: RoomOverrideInput[],
): Promise<void> {
  const access = await loadManageableRoom(db, roomId, userId, 'room.permissions.manage');

  await db.transaction(async (tx) => {
    await tx.delete(roomPermissionOverrides).where(eq(roomPermissionOverrides.roomId, roomId));
    if (overrides.length > 0) {
      await tx.insert(roomPermissionOverrides).values(
        overrides.slice(0, 100).map((override) => ({
          roomId,
          subjectType: override.subjectType,
          subjectId: override.subjectId,
          permissionKey: override.permission,
          effect: override.effect,
        })),
      );
    }
    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId: access.room.hubId,
      action: 'room.permissions.update',
      targetType: 'room',
      targetId: roomId,
      metadata: { count: overrides.length },
    });
  });
}

export async function getRoomSummary(db: Database, roomId: string, userId: string) {
  const access = await getRoomAccess(db, roomId, userId);
  requireRoomPermission(access, 'room.view');
  return access;
}

export async function listHubMembersForPicker(db: Database, hubId: string) {
  return db
    .select({
      userId: hubMembers.userId,
      displayName: sql<string>`''`,
    })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.membershipStatus, 'active')));
}

export async function assertRoomBelongsToHub(
  db: Database,
  roomId: string,
  hubId: string,
): Promise<void> {
  const [room] = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(and(eq(rooms.id, roomId), eq(rooms.hubId, hubId)))
    .limit(1);
  if (!room) throw forbidden('That room does not belong to this Hub.');
}
