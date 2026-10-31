import { and, desc, eq, ilike, isNull, ne, or } from 'drizzle-orm';
import {
  conversationMembers,
  conversations,
  hubMembers,
  hubRoles,
  hubs,
  memberRoles,
  messages,
  rooms,
  userBlocks,
  userPreferences,
  userProfiles,
  users,
  type Database,
} from '@astrivo/database';
import { forbidden, notFound, validation } from '../errors';
import { getMe } from '../auth';

export interface ProfileUpdate {
  displayName?: string;
  bio?: string;
  pronouns?: string;
  location?: string;
  links?: string[];
}

export async function updateProfile(
  db: Database,
  userId: string,
  input: ProfileUpdate,
): Promise<void> {
  await db.transaction(async (tx) => {
    if (input.displayName !== undefined) {
      await tx
        .update(users)
        .set({ displayName: input.displayName.trim(), updatedAt: new Date() })
        .where(eq(users.id, userId));
    }
    await tx
      .insert(userProfiles)
      .values({
        userId,
        bio: input.bio?.trim() || null,
        pronouns: input.pronouns?.trim() || null,
        location: input.location?.trim() || null,
        links: input.links?.slice(0, 4) ?? [],
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userProfiles.userId,
        set: {
          ...(input.bio !== undefined ? { bio: input.bio.trim() || null } : {}),
          ...(input.pronouns !== undefined ? { pronouns: input.pronouns.trim() || null } : {}),
          ...(input.location !== undefined ? { location: input.location.trim() || null } : {}),
          ...(input.links !== undefined ? { links: input.links.slice(0, 4) } : {}),
          updatedAt: new Date(),
        },
      });
  });
}

export interface PreferencesUpdate {
  theme?: 'dark' | 'light' | 'system';
  presenceVisibility?: 'online' | 'away' | 'invisible';
  reducedMotion?: boolean;
  messageDensity?: 'comfortable' | 'compact';
  dmPrivacy?: 'everyone' | 'shared_hubs' | 'nobody';
}

export async function updatePreferences(
  db: Database,
  userId: string,
  input: PreferencesUpdate,
): Promise<void> {
  const values = {
    ...(input.theme !== undefined ? { theme: input.theme } : {}),
    ...(input.presenceVisibility !== undefined
      ? { presenceVisibility: input.presenceVisibility }
      : {}),
    ...(input.reducedMotion !== undefined ? { reducedMotion: input.reducedMotion } : {}),
    ...(input.messageDensity !== undefined ? { messageDensity: input.messageDensity } : {}),
    ...(input.dmPrivacy !== undefined ? { dmPrivacy: input.dmPrivacy } : {}),
    updatedAt: new Date(),
  };

  await db
    .insert(userPreferences)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: userPreferences.userId, set: values });
}

export async function ensureEmailVerified(db: Database, userId: string): Promise<void> {
  const [row] = await db
    .select({ emailVerifiedAt: users.emailVerifiedAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) throw notFound('Account not found.');
  if (!row.emailVerifiedAt) {
    throw forbidden('Verify your email address before creating or joining Hubs.');
  }
}

export async function getPublicProfile(db: Database, username: string, viewerId: string) {
  const normalized = username.trim().toLowerCase();
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
      createdAt: users.createdAt,
      bio: userProfiles.bio,
      pronouns: userProfiles.pronouns,
      location: userProfiles.location,
      links: userProfiles.links,
      presence: userPreferences.presenceVisibility,
      status: users.status,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .leftJoin(userPreferences, eq(userPreferences.userId, users.id))
    .where(and(eq(users.usernameNormalized, normalized), isNull(users.deletedAt)))
    .limit(1);

  if (!row) throw notFound('That member could not be found.');

  const blocked = await db
    .select({ blockedId: userBlocks.blockedId })
    .from(userBlocks)
    .where(eq(userBlocks.blockerId, viewerId));
  const isBlocked = blocked.some((entry) => entry.blockedId === row.id);

  const publicHubs = await db
    .select({ id: hubs.id, name: hubs.name, slug: hubs.slug })
    .from(hubMembers)
    .innerJoin(hubs, eq(hubs.id, hubMembers.hubId))
    .where(
      and(
        eq(hubMembers.userId, row.id),
        eq(hubMembers.membershipStatus, 'active'),
        eq(hubs.visibility, 'public'),
        isNull(hubs.deletedAt),
      ),
    )
    .limit(12);

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    color: row.color,
    bio: row.bio,
    pronouns: row.pronouns,
    location: row.location,
    links: row.links ?? [],
    joinedAt: row.createdAt.toISOString(),
    presence: row.presence ?? 'online',
    isBlocked,
    isSelf: row.id === viewerId,
    publicHubs,
  };
}

export async function blockUser(
  db: Database,
  blockerId: string,
  blockedId: string,
): Promise<void> {
  if (blockerId === blockedId) throw validation('You cannot block yourself.');
  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, blockedId), isNull(users.deletedAt)))
    .limit(1);
  if (!target) throw notFound('That member could not be found.');

  await db.insert(userBlocks).values({ blockerId, blockedId }).onConflictDoNothing();
}

export async function unblockUser(
  db: Database,
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await db
    .delete(userBlocks)
    .where(and(eq(userBlocks.blockerId, blockerId), eq(userBlocks.blockedId, blockedId)));
}

export async function listBlockedUsers(db: Database, userId: string) {
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
      blockedAt: userBlocks.createdAt,
    })
    .from(userBlocks)
    .innerJoin(users, eq(users.id, userBlocks.blockedId))
    .where(eq(userBlocks.blockerId, userId))
    .orderBy(desc(userBlocks.createdAt));

  return rows.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    color: row.color,
    blockedAt: row.blockedAt.toISOString(),
  }));
}

export async function isBlockedEitherWay(
  db: Database,
  userId: string,
  otherUserId: string,
): Promise<boolean> {
  const rows = await db
    .select({ blockerId: userBlocks.blockerId })
    .from(userBlocks)
    .where(
      or(
        and(eq(userBlocks.blockerId, userId), eq(userBlocks.blockedId, otherUserId)),
        and(eq(userBlocks.blockerId, otherUserId), eq(userBlocks.blockedId, userId)),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function searchMembers(db: Database, userId: string, query: string) {
  const term = query.trim();
  if (term.length < 2) return [];
  const pattern = `%${term.replace(/[%_]/g, '\\$&')}%`;

  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
    })
    .from(users)
    .where(
      and(
        isNull(users.deletedAt),
        eq(users.status, 'active'),
        ne(users.id, userId),
        or(ilike(users.username, pattern), ilike(users.displayName, pattern)),
      ),
    )
    .limit(10);

  return rows;
}

export async function exportAccountData(db: Database, userId: string) {
  const me = await getMe(db, userId);

  const memberships = await db
    .select({
      hubId: hubs.id,
      hubName: hubs.name,
      roleName: hubRoles.name,
      joinedAt: hubMembers.joinedAt,
    })
    .from(hubMembers)
    .innerJoin(hubs, eq(hubs.id, hubMembers.hubId))
    .leftJoin(
      memberRoles,
      and(eq(memberRoles.hubId, hubMembers.hubId), eq(memberRoles.userId, hubMembers.userId)),
    )
    .leftJoin(hubRoles, eq(hubRoles.id, memberRoles.roleId))
    .where(and(eq(hubMembers.userId, userId), eq(hubMembers.membershipStatus, 'active')));

  const authored = await db
    .select({
      id: messages.id,
      roomName: rooms.name,
      body: messages.body,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(rooms, eq(rooms.id, messages.roomId))
    .where(eq(messages.authorId, userId))
    .orderBy(desc(messages.createdAt))
    .limit(1000);

  const directConversations = await db
    .select({ id: conversations.id, kind: conversations.kind, title: conversations.title })
    .from(conversations)
    .innerJoin(conversationMembers, eq(conversationMembers.conversationId, conversations.id))
    .where(eq(conversationMembers.userId, userId));

  return {
    exportedAt: new Date().toISOString(),
    account: me,
    memberships,
    directConversations,
    authoredMessages: authored,
    note: 'Private messages from other members are excluded. Attachments are not enabled in this build.',
  };
}
