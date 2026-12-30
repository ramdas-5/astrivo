import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import {
  hubBans,
  hubMembers,
  hubRoles,
  hubs,
  memberRoles,
  userProfiles,
  users,
  type Database,
} from '@astrivo/database';
import {
  uuidSchema,
  type HubDirectoryDto,
  type JoinHubResultDto,
  type PublicProfileDto,
  type SearchResultsDto,
  type SearchScope,
  type UserSummaryDto,
} from '@astrivo/contracts';
import { forbidden, notFound, validation } from '../errors';
import { escapeLikePattern } from './hubs';
import { recordAudit } from './audit';
import { getFriendshipStates, getFriendshipState } from './friendships';

export const DEFAULT_DISCOVERY_LIMIT = 24;

const activeMemberCountSql = sql<number>`(
  select count(*)::int from ${hubMembers} hm
  where hm.hub_id = ${hubs.id} and hm.membership_status = 'active'
)`;

function containsPattern(query: string): string {
  return `%${escapeLikePattern(query)}%`;
}

/**
 * Lists or searches public Hubs. Private Hubs are filtered in SQL so they
 * can never be enumerated through search, and deleted Hubs are excluded.
 */
export async function searchHubs(
  db: Database,
  viewerId: string,
  query = '',
  limit = DEFAULT_DISCOVERY_LIMIT,
): Promise<HubDirectoryDto[]> {
  const term = query.trim();
  const boundedLimit = Math.min(Math.max(1, limit), 50);
  const pattern = term ? containsPattern(term) : null;

  const rows = await db
    .select({
      id: hubs.id,
      name: hubs.name,
      slug: hubs.slug,
      description: hubs.description,
      iconKey: hubs.iconKey,
      visibility: hubs.visibility,
      ownerId: hubs.ownerId,
      memberCount: activeMemberCountSql,
      membershipStatus: hubMembers.membershipStatus,
    })
    .from(hubs)
    .leftJoin(
      hubMembers,
      and(eq(hubMembers.hubId, hubs.id), eq(hubMembers.userId, viewerId)),
    )
    .where(
      and(
        eq(hubs.visibility, 'public'),
        isNull(hubs.deletedAt),
        pattern ? ilike(hubs.name, pattern) : undefined,
      ),
    )
    .orderBy(desc(activeMemberCountSql), asc(hubs.name))
    .limit(boundedLimit);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    iconKey: row.iconKey,
    visibility: row.visibility,
    memberCount: Number(row.memberCount ?? 0),
    isMember: row.membershipStatus === 'active' || row.ownerId === viewerId,
    isOwner: row.ownerId === viewerId,
  }));
}

/**
 * Searches active, non-deleted users by username or display name. Only safe
 * public profile fields are selected; email, sessions and credentials never
 * leave the database.
 */
export async function searchUsers(
  db: Database,
  query: string,
  limit = DEFAULT_DISCOVERY_LIMIT,
  viewerId?: string,
): Promise<UserSummaryDto[]> {
  const term = query.trim();
  if (!term) return [];
  const boundedLimit = Math.min(Math.max(1, limit), 50);
  const pattern = containsPattern(term);

  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarColor: users.avatarColor,
      bio: userProfiles.bio,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(
      and(
        eq(users.status, 'active'),
        isNull(users.deletedAt),
        viewerId ? sql`${users.id} <> ${viewerId}::uuid` : undefined,
        or(ilike(users.username, pattern), ilike(users.displayName, pattern)),
      ),
    )
    .orderBy(asc(users.username))
    .limit(boundedLimit);

  const states = viewerId
    ? await getFriendshipStates(
        db,
        viewerId,
        rows.map((row) => row.id),
      )
    : new Map();

  return rows.map((row) => {
    const state = states.get(row.id);
    return {
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      color: row.avatarColor,
      bio: row.bio ?? null,
      friendshipStatus: state?.status ?? 'none',
      friendshipRequestId: state?.requestId ?? null,
    };
  });
}

export interface SearchDirectoryInput {
  query?: string;
  scope?: SearchScope;
  limit?: number;
}

/** Scoped discovery query used by `GET /api/v1/search` and the search page. */
export async function searchDirectory(
  db: Database,
  viewerId: string,
  input: SearchDirectoryInput = {},
): Promise<SearchResultsDto> {
  const query = input.query?.trim() ?? '';
  if (query.length > 80) {
    throw validation('Search terms must be 80 characters or fewer.');
  }
  const scope = input.scope ?? 'all';
  if (scope !== 'all' && scope !== 'hubs' && scope !== 'users') {
    throw validation('Choose a valid search scope.');
  }

  const [hubResults, userResults] = await Promise.all([
    scope === 'users'
      ? Promise.resolve<HubDirectoryDto[]>([])
      : searchHubs(db, viewerId, query, input.limit),
    scope === 'hubs' || !query
      ? Promise.resolve<UserSummaryDto[]>([])
      : searchUsers(db, query, input.limit, viewerId),
  ]);

  return { query, scope, hubs: hubResults, users: userResults };
}

/** Public profile lookup used by `/u/[username]`. */
export async function getPublicProfile(
  db: Database,
  username: string,
  viewerId?: string,
): Promise<PublicProfileDto | null> {
  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatarColor: users.avatarColor,
      createdAt: users.createdAt,
      bio: userProfiles.bio,
      pronouns: userProfiles.pronouns,
      location: userProfiles.location,
      links: userProfiles.links,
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

  if (!row) return null;

  const state = viewerId ? await getFriendshipState(db, viewerId, row.id) : null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    color: row.avatarColor,
    bio: row.bio ?? null,
    pronouns: row.pronouns ?? null,
    location: row.location ?? null,
    links: Array.isArray(row.links) ? row.links : [],
    joinedAt: row.createdAt.toISOString(),
    ...(state ? { friendshipStatus: state.status, friendshipRequestId: state.requestId } : {}),
  };
}

/**
 * Joins a public Hub directly from the directory. Private Hubs are reported
 * as missing so the endpoint cannot be used to probe whether they exist.
 */
export async function joinPublicHub(
  db: Database,
  hubId: string,
  userId: string,
): Promise<JoinHubResultDto> {
  if (!uuidSchema.safeParse(hubId).success) {
    throw notFound('That Hub is not available to join.');
  }

  const [hub] = await db
    .select({
      id: hubs.id,
      name: hubs.name,
      ownerId: hubs.ownerId,
      visibility: hubs.visibility,
    })
    .from(hubs)
    .where(and(eq(hubs.id, hubId), isNull(hubs.deletedAt)))
    .limit(1);

  if (!hub || hub.visibility !== 'public') {
    throw notFound('That Hub is not available to join.');
  }

  if (hub.ownerId === userId) {
    return { hubId: hub.id, hubName: hub.name, alreadyMember: true };
  }

  const [membership] = await db
    .select({ status: hubMembers.membershipStatus })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, hub.id), eq(hubMembers.userId, userId)))
    .limit(1);

  if (membership?.status === 'active') {
    return { hubId: hub.id, hubName: hub.name, alreadyMember: true };
  }
  if (membership?.status === 'kicked' || membership?.status === 'banned') {
    throw forbidden('You cannot join this Hub.');
  }

  const [ban] = await db
    .select({ id: hubBans.id })
    .from(hubBans)
    .where(and(eq(hubBans.hubId, hub.id), eq(hubBans.userId, userId)))
    .limit(1);
  if (ban) throw forbidden('You cannot join this Hub.');

  await db.transaction(async (tx) => {
    await tx
      .insert(hubMembers)
      .values({ hubId: hub.id, userId, membershipStatus: 'active' })
      .onConflictDoUpdate({
        target: [hubMembers.hubId, hubMembers.userId],
        set: { membershipStatus: 'active', joinedAt: new Date() },
      });

    const [memberRole] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, hub.id), eq(hubRoles.key, 'member')))
      .limit(1);
    if (memberRole) {
      await tx
        .insert(memberRoles)
        .values({ hubId: hub.id, userId, roleId: memberRole.id })
        .onConflictDoNothing();
    }

    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId: hub.id,
      action: 'hub.join',
      targetType: 'member',
      targetId: userId,
      metadata: { via: 'directory' },
    });
  });

  return { hubId: hub.id, hubName: hub.name, alreadyMember: false };
}
