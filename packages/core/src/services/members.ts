import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  hubBans,
  hubMembers,
  hubRoles,
  hubTimeouts,
  hubs,
  memberRoles,
  moderationActions,
  users,
  type Database,
} from '@astrivo/database';
import type { MemberDto } from '@astrivo/contracts';
import { conflict, forbidden, notFound } from '../errors';
import { getHubAccess, requireHubAccess } from '../access';
import { recordAudit } from './audit';
import { removeUserFromVoice } from './media';

export async function listMembers(
  db: Database,
  hubId: string,
  userId: string,
): Promise<MemberDto[]> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.members.view');

  const rows = await db
    .select({
      userId: hubMembers.userId,
      username: users.username,
      displayName: users.displayName,
      color: users.avatarColor,
      joinedAt: hubMembers.joinedAt,
      roleId: hubRoles.id,
      roleName: hubRoles.name,
      rolePriority: hubRoles.priority,
    })
    .from(hubMembers)
    .innerJoin(users, eq(users.id, hubMembers.userId))
    .leftJoin(memberRoles, and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, hubMembers.userId)))
    .leftJoin(hubRoles, eq(hubRoles.id, memberRoles.roleId))
    .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.membershipStatus, 'active')))
    .orderBy(asc(users.displayName));

  const byUser = new Map<string, MemberDto>();
  for (const row of rows) {
    const existing = byUser.get(row.userId);
    const candidate: MemberDto = {
      userId: row.userId,
      username: row.username,
      displayName: row.displayName,
      color: row.color,
      roleId: row.roleId ?? '',
      roleName: row.roleName ?? 'No role',
      rolePriority: row.rolePriority ?? 0,
      joinedAt: row.joinedAt.toISOString(),
      isOwner: row.userId === access!.hub.ownerId,
    };
    if (!existing || candidate.rolePriority > existing.rolePriority) {
      byUser.set(row.userId, candidate);
    }
  }

  return [...byUser.values()].sort((a, b) => {
    if (a.isOwner) return -1;
    if (b.isOwner) return 1;
    if (b.rolePriority !== a.rolePriority) return b.rolePriority - a.rolePriority;
    return a.displayName.localeCompare(b.displayName);
  });
}

async function loadTarget(db: Database, hubId: string, targetUserId: string, actorId: string) {
  const actor = await getHubAccess(db, hubId, actorId);
  const target = await getHubAccess(db, hubId, targetUserId);
  if (!actor) throw notFound('That Hub could not be found.');
  if (!target || !target.isMember) throw notFound('That member could not be found.');
  if (target.isOwner) throw forbidden('The Hub owner cannot be moderated.');
  if (targetUserId === actorId) throw conflict('You cannot moderate yourself.');
  if (!actor.isOwner && target.maxPriority >= actor.maxPriority) {
    throw forbidden('You cannot act on a member at or above your own level.');
  }
  return { actor, target };
}

export async function kickMember(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
  reason?: string,
): Promise<void> {
  const { actor } = await loadTarget(db, hubId, targetUserId, actorId);
  requireHubAccess(actor, 'hub.members.manage');

  await db.transaction(async (tx) => {
    await tx
      .update(hubMembers)
      .set({ membershipStatus: 'kicked' })
      .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.userId, targetUserId)));
    await tx
      .delete(memberRoles)
      .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, targetUserId)));
    await tx.insert(moderationActions).values({
      actorId,
      hubId,
      targetUserId,
      action: 'kick',
      reason: reason ?? null,
    });
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'member.kick',
      targetType: 'member',
      targetId: targetUserId,
      metadata: { reason: reason ?? null },
    });
  });

  await removeUserFromVoice(db, hubId, targetUserId);
}

export async function banMember(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
  options: { reason?: string; durationHours?: number } = {},
): Promise<void> {
  const { actor } = await loadTarget(db, hubId, targetUserId, actorId);
  requireHubAccess(actor, 'moderation.action');

  const expiresAt = options.durationHours
    ? new Date(Date.now() + options.durationHours * 60 * 60 * 1000)
    : null;

  await db.transaction(async (tx) => {
    await tx
      .insert(hubBans)
      .values({
        hubId,
        userId: targetUserId,
        actorId,
        reason: options.reason ?? null,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: [hubBans.hubId, hubBans.userId],
        set: { actorId, reason: options.reason ?? null, expiresAt },
      });
    await tx
      .update(hubMembers)
      .set({ membershipStatus: 'banned' })
      .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.userId, targetUserId)));
    await tx
      .delete(memberRoles)
      .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, targetUserId)));
    await tx.insert(moderationActions).values({
      actorId,
      hubId,
      targetUserId,
      action: 'ban',
      reason: options.reason ?? null,
      metadata: expiresAt ? { expiresAt: expiresAt.toISOString() } : {},
    });
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'member.ban',
      targetType: 'member',
      targetId: targetUserId,
      metadata: { reason: options.reason ?? null, expiresAt: expiresAt?.toISOString() ?? null },
    });
  });

  await removeUserFromVoice(db, hubId, targetUserId);
}

export async function unbanMember(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
): Promise<void> {
  const actor = await getHubAccess(db, hubId, actorId);
  requireHubAccess(actor, 'moderation.action');

  await db.transaction(async (tx) => {
    await tx
      .delete(hubBans)
      .where(and(eq(hubBans.hubId, hubId), eq(hubBans.userId, targetUserId)));
    await tx
      .update(hubMembers)
      .set({ membershipStatus: 'left' })
      .where(
        and(
          eq(hubMembers.hubId, hubId),
          eq(hubMembers.userId, targetUserId),
          eq(hubMembers.membershipStatus, 'banned'),
        ),
      );
    await tx.insert(moderationActions).values({
      actorId,
      hubId,
      targetUserId,
      action: 'unban',
    });
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'member.unban',
      targetType: 'member',
      targetId: targetUserId,
    });
  });
}

export async function timeoutMember(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
  options: { durationHours: number; reason?: string },
): Promise<void> {
  const { actor } = await loadTarget(db, hubId, targetUserId, actorId);
  requireHubAccess(actor, 'moderation.action');

  const until = new Date(Date.now() + options.durationHours * 60 * 60 * 1000);

  await db.transaction(async (tx) => {
    await tx.insert(hubTimeouts).values({
      hubId,
      userId: targetUserId,
      actorId,
      until,
      scope: 'send',
    });
    await tx.insert(moderationActions).values({
      actorId,
      hubId,
      targetUserId,
      action: 'timeout',
      reason: options.reason ?? null,
      metadata: { until: until.toISOString() },
    });
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'member.timeout',
      targetType: 'member',
      targetId: targetUserId,
      metadata: { until: until.toISOString() },
    });
  });
}

export async function listBans(db: Database, hubId: string, userId: string) {
  const actor = await getHubAccess(db, hubId, userId);
  requireHubAccess(actor, 'moderation.action');

  const rows = await db
    .select({
      userId: hubBans.userId,
      displayName: users.displayName,
      username: users.username,
      reason: hubBans.reason,
      expiresAt: hubBans.expiresAt,
      createdAt: hubBans.createdAt,
    })
    .from(hubBans)
    .innerJoin(users, eq(users.id, hubBans.userId))
    .where(eq(hubBans.hubId, hubId))
    .orderBy(asc(hubBans.createdAt));

  return rows.map((row) => ({
    userId: row.userId,
    displayName: row.displayName,
    username: row.username,
    reason: row.reason,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function transferOwnership(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
): Promise<void> {
  const actor = await getHubAccess(db, hubId, actorId);
  if (!actor || !actor.isOwner) {
    throw forbidden('Only the current owner can transfer ownership.');
  }
  const target = await getHubAccess(db, hubId, targetUserId);
  if (!target || !target.isMember) throw notFound('Choose an active member of this Hub.');
  if (targetUserId === actorId) throw conflict('You already own this Hub.');

  await db.transaction(async (tx) => {
    await tx.update(hubs).set({ ownerId: targetUserId }).where(eq(hubs.id, hubId));

    const [ownerRole] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, hubId), eq(hubRoles.key, 'owner')))
      .limit(1);
    const [adminRole] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, hubId), eq(hubRoles.key, 'admin')))
      .limit(1);

    if (ownerRole) {
      await tx
        .insert(memberRoles)
        .values({ hubId, userId: targetUserId, roleId: ownerRole.id })
        .onConflictDoNothing();
      await tx
        .delete(memberRoles)
        .where(
          and(
            eq(memberRoles.hubId, hubId),
            eq(memberRoles.userId, actorId),
            eq(memberRoles.roleId, ownerRole.id),
          ),
        );
    }

    if (adminRole) {
      await tx
        .insert(memberRoles)
        .values({ hubId, userId: actorId, roleId: adminRole.id })
        .onConflictDoNothing();
    }

    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'hub.ownership.transfer',
      targetType: 'member',
      targetId: targetUserId,
    });
  });
}

export async function removeMemberRoleRows(db: Database, hubId: string, userId: string) {
  await db
    .delete(memberRoles)
    .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, userId)));
}

export async function listActiveMemberIds(db: Database, hubId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: hubMembers.userId })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.membershipStatus, 'active')));
  return rows.map((row) => row.userId);
}

export async function listRolesInHub(db: Database, hubId: string) {
  return db
    .select({ id: hubRoles.id, name: hubRoles.name, priority: hubRoles.priority })
    .from(hubRoles)
    .where(eq(hubRoles.hubId, hubId));
}

export async function getMemberRoleIds(db: Database, hubId: string, userId: string) {
  const rows = await db
    .select({ roleId: memberRoles.roleId })
    .from(memberRoles)
    .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, userId)));
  return rows.map((row) => row.roleId);
}

export async function getActiveMemberIdsFrom(
  db: Database,
  hubId: string,
  userIds: string[],
): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await db
    .select({ userId: hubMembers.userId })
    .from(hubMembers)
    .where(
      and(
        eq(hubMembers.hubId, hubId),
        eq(hubMembers.membershipStatus, 'active'),
        inArray(hubMembers.userId, userIds),
      ),
    );
  return rows.map((row) => row.userId);
}
