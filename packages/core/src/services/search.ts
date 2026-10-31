import { and, desc, eq, ilike, inArray, isNull, notInArray } from 'drizzle-orm';
import { messages, rooms, userBlocks, users, type Database } from '@astrivo/database';
import { getHubAccess, requireHubAccess } from '../access';
import { getRoomNavigation } from './rooms';
import { listHubs } from './hubs';

export interface RoomSearchHit {
  hubId: string;
  hubName: string;
  roomId: string;
  roomName: string;
  kind: 'text' | 'voice';
  topic: string | null;
}

export interface MessageSearchHit {
  hubId: string;
  hubName: string;
  roomId: string;
  roomName: string;
  messageId: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface SearchResults {
  rooms: RoomSearchHit[];
  messages: MessageSearchHit[];
  query: string;
}

function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&');
}

async function searchHub(
  db: Database,
  userId: string,
  hubId: string,
  query: string,
  limit: number,
): Promise<SearchResults> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.view');

  const navigation = await getRoomNavigation(db, hubId, userId);
  const allRooms = navigation.categories.flatMap((category) => category.rooms);
  const normalized = query.toLowerCase();

  const roomHits: RoomSearchHit[] = allRooms
    .filter(
      (room) =>
        room.name.toLowerCase().includes(normalized) ||
        (room.topic ?? '').toLowerCase().includes(normalized),
    )
    .slice(0, limit)
    .map((room) => ({
      hubId,
      hubName: access.hub.name,
      roomId: room.id,
      roomName: room.name,
      kind: room.kind,
      topic: room.topic,
    }));

  const textRoomIds = allRooms.filter((room) => room.kind === 'text').map((room) => room.id);
  if (textRoomIds.length === 0) {
    return { rooms: roomHits, messages: [], query };
  }

  const blocked = await db
    .select({ blockedId: userBlocks.blockedId })
    .from(userBlocks)
    .where(eq(userBlocks.blockerId, userId));

  const conditions = [
    inArray(messages.roomId, textRoomIds),
    isNull(messages.deletedAt),
    ilike(messages.body, `%${escapeLike(query)}%`),
  ];
  if (blocked.length > 0) {
    conditions.push(notInArray(messages.authorId, blocked.map((row) => row.blockedId)));
  }

  const rows = await db
    .select({
      messageId: messages.id,
      roomId: messages.roomId,
      roomName: rooms.name,
      body: messages.body,
      createdAt: messages.createdAt,
      authorName: users.displayName,
    })
    .from(messages)
    .innerJoin(rooms, eq(rooms.id, messages.roomId))
    .innerJoin(users, eq(users.id, messages.authorId))
    .where(and(...conditions))
    .orderBy(desc(messages.seq))
    .limit(limit);

  return {
    rooms: roomHits,
    messages: rows.map((row) => ({
      hubId,
      hubName: access.hub.name,
      roomId: row.roomId,
      roomName: row.roomName,
      messageId: row.messageId,
      body: row.body,
      authorName: row.authorName,
      createdAt: row.createdAt.toISOString(),
    })),
    query,
  };
}

export async function searchAccessibleContent(
  db: Database,
  userId: string,
  query: string,
  options: { hubId?: string; limit?: number } = {},
): Promise<SearchResults> {
  const term = query.trim();
  const limit = Math.min(Math.max(options.limit ?? 20, 1), 50);
  if (term.length < 2) return { rooms: [], messages: [], query: term };

  if (options.hubId) {
    return searchHub(db, userId, options.hubId, term, limit);
  }

  const hubs = await listHubs(db, userId);
  const results: SearchResults = { rooms: [], messages: [], query: term };

  // Search each accessible Hub with a small per-Hub budget so one busy
  // community cannot drown out the rest. Authorization is re-checked per Hub.
  for (const hub of hubs.slice(0, 25)) {
    try {
      const partial = await searchHub(db, userId, hub.id, term, 5);
      results.rooms.push(...partial.rooms);
      results.messages.push(...partial.messages);
    } catch {
      // Hubs the viewer cannot access are silently skipped.
    }
    if (results.messages.length >= limit) break;
  }

  return {
    rooms: results.rooms.slice(0, limit),
    messages: results.messages.slice(0, limit),
    query: term,
  };
}
