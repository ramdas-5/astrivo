import { and, eq, ne } from 'drizzle-orm';
import { conversationMembers, conversations, type Database } from '@astrivo/database';
import { uuidSchema } from '@astrivo/contracts';
import { forbidden, notFound } from '../errors';
import { areAcceptedFriends } from './friendships';

export interface ConversationAccess {
  conversationId: string;
  kind: 'dm';
  otherUserId: string;
}

/**
 * Every conversation read, write, subscription and attachment check goes
 * through here. A DM is only accessible while both people are still accepted
 * friends; unfriending revokes access immediately.
 */
export async function assertConversationAccess(
  db: Database,
  conversationId: string,
  userId: string,
): Promise<ConversationAccess> {
  if (!uuidSchema.safeParse(conversationId).success) {
    throw notFound('That conversation could not be found.');
  }

  const [membership] = await db
    .select({ id: conversations.id, kind: conversations.kind })
    .from(conversationMembers)
    .innerJoin(conversations, eq(conversations.id, conversationMembers.conversationId))
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        eq(conversationMembers.userId, userId),
      ),
    )
    .limit(1);
  if (!membership) throw notFound('That conversation could not be found.');

  const others = await db
    .select({ userId: conversationMembers.userId })
    .from(conversationMembers)
    .where(
      and(
        eq(conversationMembers.conversationId, conversationId),
        ne(conversationMembers.userId, userId),
      ),
    );
  if (others.length !== 1 || !others[0]) {
    throw forbidden('Only accepted friends can exchange direct messages.');
  }
  const otherUserId = others[0].userId;
  if (!(await areAcceptedFriends(db, userId, otherUserId))) {
    throw forbidden('Only accepted friends can exchange direct messages.');
  }

  return { conversationId: membership.id, kind: 'dm', otherUserId };
}
