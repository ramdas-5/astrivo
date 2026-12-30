import { and, eq, inArray, or } from 'drizzle-orm';
import { friendships, outboxEvents, type Database } from '@astrivo/database';
import type { FriendshipStatus } from '@astrivo/contracts';

/** Canonical pair key so each pair of people has at most one friendship row. */
export function friendshipPairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export interface FriendshipSummaryRow {
  id: string;
  requesterId: string;
  recipientId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: Date;
  respondedAt: Date | null;
}

export async function getFriendshipRowBetween(
  db: Database,
  userA: string,
  userB: string,
): Promise<FriendshipSummaryRow | null> {
  if (userA === userB) return null;
  const [row] = await db
    .select({
      id: friendships.id,
      requesterId: friendships.requesterId,
      recipientId: friendships.recipientId,
      status: friendships.status,
      createdAt: friendships.createdAt,
      respondedAt: friendships.respondedAt,
    })
    .from(friendships)
    .where(eq(friendships.pairKey, friendshipPairKey(userA, userB)))
    .limit(1);
  return row ?? null;
}

export async function areAcceptedFriends(
  db: Database,
  userA: string,
  userB: string,
): Promise<boolean> {
  const row = await getFriendshipRowBetween(db, userA, userB);
  return row?.status === 'accepted';
}

export function friendshipStatusForViewer(
  row: Pick<FriendshipSummaryRow, 'requesterId' | 'recipientId' | 'status'> | null,
  viewerId: string,
): FriendshipStatus {
  if (!row) return 'none';
  if (row.status === 'accepted') return 'friends';
  if (row.status !== 'pending') return 'none';
  return row.requesterId === viewerId ? 'outgoing' : 'incoming';
}

export async function getFriendshipState(
  db: Database,
  viewerId: string,
  targetId: string,
): Promise<{ status: FriendshipStatus; requestId: string | null }> {
  if (viewerId === targetId) return { status: 'none', requestId: null };
  const row = await getFriendshipRowBetween(db, viewerId, targetId);
  return {
    status: friendshipStatusForViewer(row, viewerId),
    requestId: row && row.status === 'pending' ? row.id : null,
  };
}

export async function getFriendshipStates(
  db: Database,
  viewerId: string,
  targetIds: string[],
): Promise<Map<string, { status: FriendshipStatus; requestId: string | null }>> {
  const unique = [...new Set(targetIds)].filter((id) => id !== viewerId);
  const result = new Map<string, { status: FriendshipStatus; requestId: string | null }>();
  if (unique.length === 0) return result;

  const rows = await db
    .select({
      id: friendships.id,
      requesterId: friendships.requesterId,
      recipientId: friendships.recipientId,
      status: friendships.status,
    })
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, viewerId), inArray(friendships.recipientId, unique)),
        and(eq(friendships.recipientId, viewerId), inArray(friendships.requesterId, unique)),
      ),
    );

  for (const row of rows) {
    const otherId = row.requesterId === viewerId ? row.recipientId : row.requesterId;
    result.set(otherId, {
      status: friendshipStatusForViewer(row, viewerId),
      requestId: row.status === 'pending' ? row.id : null,
    });
  }
  return result;
}

export async function listAcceptedFriendIds(db: Database, userId: string): Promise<string[]> {
  const rows = await db
    .select({ requesterId: friendships.requesterId, recipientId: friendships.recipientId })
    .from(friendships)
    .where(
      and(
        eq(friendships.status, 'accepted'),
        or(eq(friendships.requesterId, userId), eq(friendships.recipientId, userId)),
      ),
    );
  return rows.map((row) => (row.requesterId === userId ? row.recipientId : row.requesterId));
}

/**
 * Durable outbox fan-out marker so both participants' open views refresh their
 * friend lists, badges and presence after a request changes state.
 */
export async function enqueueFriendsUpdated(
  db: Database,
  friendshipId: string,
  userIds: string[],
): Promise<void> {
  await db.insert(outboxEvents).values({
    aggregateType: 'friendship',
    aggregateId: friendshipId,
    eventType: 'friends:updated',
    payload: { friendshipId, userIds: [...new Set(userIds)] },
  });
}
