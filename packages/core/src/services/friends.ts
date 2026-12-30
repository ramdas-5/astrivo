import { and, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import {
  conversations,
  friendships,
  userProfiles,
  users,
  type Database,
} from '@astrivo/database';
import {
  usernameSchema,
  uuidSchema,
  type FriendDto,
  type FriendRequestDto,
  type FriendsOverviewDto,
  type UserSummaryDto,
} from '@astrivo/contracts';
import { conflict, notFound, validation } from '../errors';
import { asExecutor } from '../db';
import {
  enqueueFriendsUpdated,
  friendshipPairKey,
  type FriendshipSummaryRow,
} from './friendships';
import { getPresenceMap } from './presence';
import { ensureDmConversationInTx } from './dms';
import { createNotificationWithOutbox } from './notifications';

interface UserRowWithBio {
  id: string;
  username: string;
  displayName: string;
  color: string;
  bio: string | null;
}

async function loadUserSummaries(
  db: Database,
  ids: string[],
): Promise<Map<string, UserSummaryDto>> {
  const unique = [...new Set(ids)];
  const map = new Map<string, UserSummaryDto>();
  if (unique.length === 0) return map;

  const rows: UserRowWithBio[] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
      bio: userProfiles.bio,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(inArray(users.id, unique));

  for (const row of rows) {
    map.set(row.id, {
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      color: row.color,
      bio: row.bio ?? null,
    });
  }
  return map;
}

export async function countIncomingFriendRequests(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(friendships)
    .where(and(eq(friendships.recipientId, userId), eq(friendships.status, 'pending')));
  return Number(row?.count ?? 0);
}

export async function sendFriendRequest(
  db: Database,
  senderId: string,
  usernameInput: string,
): Promise<FriendRequestDto> {
  const parsed = usernameSchema.safeParse(usernameInput);
  if (!parsed.success) {
    throw validation('Enter a valid username.', {
      username: [parsed.error.issues[0]?.message ?? 'Enter a valid username.'],
    });
  }
  const normalized = parsed.data.toLowerCase();

  const [sender] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      status: users.status,
      deletedAt: users.deletedAt,
    })
    .from(users)
    .where(eq(users.id, senderId))
    .limit(1);
  if (!sender || sender.status !== 'active' || sender.deletedAt) {
    throw notFound('Your account is not available.');
  }

  const [target] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
      bio: userProfiles.bio,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        eq(users.usernameNormalized, normalized),
        eq(users.status, 'active'),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);
  if (!target) throw notFound('No active account matches that username.');
  if (target.id === senderId) {
    throw validation('You cannot send a friend request to yourself.');
  }

  const pairKey = friendshipPairKey(senderId, target.id);
  const row = await db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const [existing]: FriendshipSummaryRow[] = await tx
      .select({
        id: friendships.id,
        requesterId: friendships.requesterId,
        recipientId: friendships.recipientId,
        status: friendships.status,
        createdAt: friendships.createdAt,
        respondedAt: friendships.respondedAt,
      })
      .from(friendships)
      .where(eq(friendships.pairKey, pairKey))
      .limit(1);

    let saved: FriendshipSummaryRow | undefined;
    if (existing) {
      if (existing.status === 'accepted') {
        throw conflict('You are already friends with this person.');
      }
      if (existing.status === 'pending') {
        if (existing.requesterId === senderId) {
          throw conflict('You already have a pending friend request to this person.');
        }
        throw conflict('This person already sent you a friend request. Accept it from Friends.');
      }
      const now = new Date();
      const [updated] = await tx
        .update(friendships)
        .set({
          requesterId: senderId,
          recipientId: target.id,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
          respondedAt: null,
        })
        .where(eq(friendships.id, existing.id))
        .returning({
          id: friendships.id,
          requesterId: friendships.requesterId,
          recipientId: friendships.recipientId,
          status: friendships.status,
          createdAt: friendships.createdAt,
          respondedAt: friendships.respondedAt,
        });
      saved = updated;
    } else {
      const [created] = await tx
        .insert(friendships)
        .values({
          requesterId: senderId,
          recipientId: target.id,
          pairKey,
          status: 'pending',
        })
        .returning({
          id: friendships.id,
          requesterId: friendships.requesterId,
          recipientId: friendships.recipientId,
          status: friendships.status,
          createdAt: friendships.createdAt,
          respondedAt: friendships.respondedAt,
        });
      saved = created;
    }
    if (!saved) throw new Error('Failed to save friend request');

    await createNotificationWithOutbox(executor, {
      userId: target.id,
      type: 'friend_request',
      data: {
        friendshipId: saved.id,
        username: sender.username,
        displayName: sender.displayName,
      },
    });
    await enqueueFriendsUpdated(executor, saved.id, [senderId, target.id]);
    return saved;
  });

  return {
    id: row.id,
    direction: 'outgoing',
    user: {
      id: target.id,
      username: target.username,
      displayName: target.displayName,
      color: target.color,
      bio: target.bio ?? null,
    },
    createdAt: row.createdAt.toISOString(),
  };
}

export async function acceptFriendRequest(
  db: Database,
  requestId: string,
  userId: string,
): Promise<{ friendshipId: string; conversationId: string }> {
  if (!uuidSchema.safeParse(requestId).success) {
    throw notFound('That friend request could not be found.');
  }

  const [accepter] = await db
    .select({ id: users.id, username: users.username, displayName: users.displayName })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!accepter) throw notFound('Your account is not available.');

  return db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const [row] = await tx
      .select({
        id: friendships.id,
        requesterId: friendships.requesterId,
        recipientId: friendships.recipientId,
        status: friendships.status,
      })
      .from(friendships)
      .where(eq(friendships.id, requestId))
      .limit(1);
    if (!row || row.recipientId !== userId) {
      throw notFound('That friend request could not be found.');
    }
    if (row.status !== 'pending') {
      throw conflict('That friend request is no longer pending.');
    }

    const now = new Date();
    const updated = await tx
      .update(friendships)
      .set({ status: 'accepted', respondedAt: now, updatedAt: now })
      .where(and(eq(friendships.id, row.id), eq(friendships.status, 'pending')))
      .returning({ id: friendships.id });
    if (updated.length === 0) throw conflict('That friend request is no longer pending.');

    const conversationId = await ensureDmConversationInTx(
      executor,
      row.requesterId,
      row.recipientId,
    );

    await createNotificationWithOutbox(executor, {
      userId: row.requesterId,
      type: 'friend_accepted',
      data: {
        friendshipId: row.id,
        conversationId,
        username: accepter.username,
        displayName: accepter.displayName,
      },
    });
    await enqueueFriendsUpdated(executor, row.id, [row.requesterId, row.recipientId]);

    return { friendshipId: row.id, conversationId };
  });
}

export async function declineFriendRequest(
  db: Database,
  requestId: string,
  userId: string,
): Promise<{ friendshipId: string }> {
  if (!uuidSchema.safeParse(requestId).success) {
    throw notFound('That friend request could not be found.');
  }
  return db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const [row] = await tx
      .select({
        id: friendships.id,
        requesterId: friendships.requesterId,
        recipientId: friendships.recipientId,
        status: friendships.status,
      })
      .from(friendships)
      .where(eq(friendships.id, requestId))
      .limit(1);
    if (!row || row.recipientId !== userId) {
      throw notFound('That friend request could not be found.');
    }
    if (row.status !== 'pending') {
      throw conflict('That friend request is no longer pending.');
    }
    const now = new Date();
    const updated = await tx
      .update(friendships)
      .set({ status: 'declined', respondedAt: now, updatedAt: now })
      .where(and(eq(friendships.id, row.id), eq(friendships.status, 'pending')))
      .returning({ id: friendships.id });
    if (updated.length === 0) throw conflict('That friend request is no longer pending.');
    await enqueueFriendsUpdated(executor, row.id, [row.requesterId, row.recipientId]);
    return { friendshipId: row.id };
  });
}

export async function cancelFriendRequest(
  db: Database,
  requestId: string,
  userId: string,
): Promise<{ friendshipId: string }> {
  if (!uuidSchema.safeParse(requestId).success) {
    throw notFound('That friend request could not be found.');
  }
  return db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const [row] = await tx
      .select({
        id: friendships.id,
        requesterId: friendships.requesterId,
        recipientId: friendships.recipientId,
        status: friendships.status,
      })
      .from(friendships)
      .where(eq(friendships.id, requestId))
      .limit(1);
    if (!row || row.requesterId !== userId) {
      throw notFound('That friend request could not be found.');
    }
    if (row.status !== 'pending') {
      throw conflict('That friend request is no longer pending.');
    }
    const now = new Date();
    const updated = await tx
      .update(friendships)
      .set({ status: 'cancelled', respondedAt: now, updatedAt: now })
      .where(and(eq(friendships.id, row.id), eq(friendships.status, 'pending')))
      .returning({ id: friendships.id });
    if (updated.length === 0) throw conflict('That friend request is no longer pending.');
    await enqueueFriendsUpdated(executor, row.id, [row.requesterId, row.recipientId]);
    return { friendshipId: row.id };
  });
}

export async function removeFriend(
  db: Database,
  friendId: string,
  userId: string,
): Promise<{ friendshipId: string }> {
  if (!uuidSchema.safeParse(friendId).success) {
    throw notFound('That friend could not be found.');
  }
  if (friendId === userId) throw validation('You cannot remove yourself.');

  return db.transaction(async (tx) => {
    const executor = asExecutor(tx);
    const [row] = await tx
      .select({
        id: friendships.id,
        requesterId: friendships.requesterId,
        recipientId: friendships.recipientId,
        status: friendships.status,
      })
      .from(friendships)
      .where(eq(friendships.pairKey, friendshipPairKey(userId, friendId)))
      .limit(1);
    if (!row || row.status !== 'accepted') {
      throw notFound('That friend could not be found.');
    }
    const now = new Date();
    await tx
      .update(friendships)
      .set({ status: 'cancelled', respondedAt: now, updatedAt: now })
      .where(eq(friendships.id, row.id));
    await enqueueFriendsUpdated(executor, row.id, [row.requesterId, row.recipientId]);
    return { friendshipId: row.id };
  });
}

export async function listFriendsOverview(
  db: Database,
  userId: string,
): Promise<FriendsOverviewDto> {
  const rows: FriendshipSummaryRow[] = await db
    .select({
      id: friendships.id,
      requesterId: friendships.requesterId,
      recipientId: friendships.recipientId,
      status: friendships.status,
      createdAt: friendships.createdAt,
      respondedAt: friendships.respondedAt,
    })
    .from(friendships)
    .where(
      and(
        or(eq(friendships.requesterId, userId), eq(friendships.recipientId, userId)),
        inArray(friendships.status, ['accepted', 'pending']),
      ),
    )
    .orderBy(desc(friendships.createdAt));

  const otherIdFor = (row: FriendshipSummaryRow) =>
    row.requesterId === userId ? row.recipientId : row.requesterId;
  const userMap = await loadUserSummaries(
    db,
    rows.map((row) => otherIdFor(row)),
  );

  const acceptedRows = rows.filter((row) => row.status === 'accepted');
  const friendIds = acceptedRows.map(otherIdFor);
  const [presence, conversationRows] = await Promise.all([
    getPresenceMap(db, friendIds),
    friendIds.length === 0
      ? Promise.resolve<Array<{ id: string; dmKey: string }>>([])
      : db
          .select({ id: conversations.id, dmKey: conversations.dmKey })
          .from(conversations)
          .where(
            inArray(
              conversations.dmKey,
              acceptedRows.map((row) => friendshipPairKey(row.requesterId, row.recipientId)),
            ),
          ),
  ]);
  const conversationByKey = new Map(conversationRows.map((row) => [row.dmKey, row.id]));

  const friends: FriendDto[] = [];
  const incoming: FriendRequestDto[] = [];
  const outgoing: FriendRequestDto[] = [];

  for (const row of rows) {
    const otherId = otherIdFor(row);
    const user = userMap.get(otherId);
    if (!user) continue;
    if (row.status === 'accepted') {
      const state = presence.get(otherId);
      friends.push({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        color: user.color,
        online: state?.online ?? false,
        lastSeenAt: state?.lastSeenAt ?? null,
        friendsSince: (row.respondedAt ?? row.createdAt).toISOString(),
        conversationId:
          conversationByKey.get(friendshipPairKey(row.requesterId, row.recipientId)) ?? null,
      });
    } else if (row.recipientId === userId) {
      incoming.push({
        id: row.id,
        direction: 'incoming',
        user,
        createdAt: row.createdAt.toISOString(),
      });
    } else {
      outgoing.push({
        id: row.id,
        direction: 'outgoing',
        user,
        createdAt: row.createdAt.toISOString(),
      });
    }
  }

  friends.sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });

  return { friends, incoming, outgoing };
}
