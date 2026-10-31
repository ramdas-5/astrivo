import { and, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import {
  hubBans,
  hubMembers,
  hubRoles,
  hubs,
  invites,
  memberRoles,
  users,
  type Database,
} from '@astrivo/database';
import type { InviteDto } from '@astrivo/contracts';
import { generateToken, hashToken } from '@astrivo/security';
import { conflict, forbidden, notFound, validation } from '../errors';
import { getHubAccess, requireHubAccess } from '../access';
import { recordAudit } from './audit';
import { createNotification } from './notifications';

export interface CreateInviteResult {
  invite: InviteDto;
  /** Raw invitation code. Returned once and never stored in plaintext. */
  code: string;
}

const toInviteDto = (
  row: {
    id: string;
    createdAt: Date;
    expiresAt: Date;
    maxUses: number;
    usedCount: number;
    revokedAt: Date | null;
  },
  createdByName: string,
): InviteDto => ({
  id: row.id,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
  maxUses: row.maxUses,
  usedCount: row.usedCount,
  revokedAt: row.revokedAt?.toISOString() ?? null,
  createdByName,
});

export async function createInvite(
  db: Database,
  hubId: string,
  userId: string,
  input: { maxUses: number; expiresInDays: number },
): Promise<CreateInviteResult> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.invite');

  const code = generateToken(18);
  const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);

  const [row] = await db
    .insert(invites)
    .values({
      hubId,
      creatorId: userId,
      tokenHash: hashToken(code),
      expiresAt,
      maxUses: input.maxUses,
    })
    .returning({
      id: invites.id,
      createdAt: invites.createdAt,
      expiresAt: invites.expiresAt,
      maxUses: invites.maxUses,
      usedCount: invites.usedCount,
      revokedAt: invites.revokedAt,
    });
  if (!row) throw new Error('Failed to create invitation');

  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'invite.create',
    targetType: 'invite',
    targetId: row.id,
    metadata: { maxUses: input.maxUses, expiresAt: expiresAt.toISOString() },
  });

  return { invite: toInviteDto(row, 'You'), code };
}

export async function listInvites(
  db: Database,
  hubId: string,
  userId: string,
): Promise<InviteDto[]> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.invite');

  const rows = await db
    .select({
      id: invites.id,
      createdAt: invites.createdAt,
      expiresAt: invites.expiresAt,
      maxUses: invites.maxUses,
      usedCount: invites.usedCount,
      revokedAt: invites.revokedAt,
      creatorName: users.displayName,
    })
    .from(invites)
    .innerJoin(users, eq(users.id, invites.creatorId))
    .where(eq(invites.hubId, hubId))
    .orderBy(desc(invites.createdAt));

  return rows.map((row) => toInviteDto(row, row.creatorName));
}

export async function revokeInvite(
  db: Database,
  hubId: string,
  inviteId: string,
  userId: string,
): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.invite');

  const updated = await db
    .update(invites)
    .set({ revokedAt: new Date() })
    .where(and(eq(invites.id, inviteId), eq(invites.hubId, hubId), isNull(invites.revokedAt)))
    .returning({ id: invites.id });
  if (updated.length === 0) throw notFound('That invitation could not be found.');

  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'invite.revoke',
    targetType: 'invite',
    targetId: inviteId,
  });
}

export interface InvitePreview {
  valid: boolean;
  reason?: string;
  hubId?: string;
  hubName?: string;
  hubDescription?: string | null;
  inviterName?: string;
  expiresAt?: string;
  remainingUses?: number;
}

export async function previewInvite(db: Database, code: string): Promise<InvitePreview> {
  if (!code || code.length < 10) return { valid: false, reason: 'This invitation link is not valid.' };

  const [row] = await db
    .select({
      hubId: hubs.id,
      hubName: hubs.name,
      hubDescription: hubs.description,
      visibility: hubs.visibility,
      inviterName: users.displayName,
      expiresAt: invites.expiresAt,
      maxUses: invites.maxUses,
      usedCount: invites.usedCount,
      revokedAt: invites.revokedAt,
      deletedAt: hubs.deletedAt,
    })
    .from(invites)
    .innerJoin(hubs, eq(hubs.id, invites.hubId))
    .innerJoin(users, eq(users.id, invites.creatorId))
    .where(eq(invites.tokenHash, hashToken(code)))
    .limit(1);

  if (!row || row.deletedAt) return { valid: false, reason: 'This invitation link is not valid.' };
  if (row.revokedAt) return { valid: false, reason: 'This invitation has been revoked.' };
  if (row.expiresAt.getTime() <= Date.now()) {
    return { valid: false, reason: 'This invitation has expired. Ask a Hub administrator for a new link.' };
  }
  if (row.usedCount >= row.maxUses) {
    return { valid: false, reason: 'This invitation has reached its usage limit.' };
  }

  return {
    valid: true,
    hubId: row.hubId,
    hubName: row.hubName,
    hubDescription: row.hubDescription,
    inviterName: row.inviterName,
    expiresAt: row.expiresAt.toISOString(),
    remainingUses: Math.max(0, row.maxUses - row.usedCount),
  };
}

export interface AcceptInviteResult {
  hubId: string;
  hubName: string;
  alreadyMember: boolean;
}

export async function acceptInvite(
  db: Database,
  code: string,
  userId: string,
): Promise<AcceptInviteResult> {
  if (!code) throw validation('Invitation code is missing.');

  const [row] = await db
    .select({
      id: invites.id,
      hubId: invites.hubId,
      hubName: hubs.name,
      maxUses: invites.maxUses,
      usedCount: invites.usedCount,
      expiresAt: invites.expiresAt,
      revokedAt: invites.revokedAt,
    })
    .from(invites)
    .innerJoin(hubs, eq(hubs.id, invites.hubId))
    .where(eq(invites.tokenHash, hashToken(code)))
    .limit(1);

  if (!row) throw notFound('That invitation link is not valid.');
  if (row.revokedAt) throw forbidden('This invitation has been revoked.');
  if (row.expiresAt.getTime() <= Date.now()) {
    throw forbidden('This invitation has expired. Ask a Hub administrator for a new link.');
  }

  const [existingMembership] = await db
    .select({ status: hubMembers.membershipStatus })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, row.hubId), eq(hubMembers.userId, userId)))
    .limit(1);

  if (existingMembership?.status === 'active') {
    return { hubId: row.hubId, hubName: row.hubName, alreadyMember: true };
  }

  const [ban] = await db
    .select({ id: hubBans.id })
    .from(hubBans)
    .where(and(eq(hubBans.hubId, row.hubId), eq(hubBans.userId, userId)))
    .limit(1);
  if (ban) throw forbidden('You cannot join this Hub.');

  await db.transaction(async (tx) => {
    const claimed = await tx
      .update(invites)
      .set({ usedCount: sql`${invites.usedCount} + 1` })
      .where(
        and(
          eq(invites.id, row.id),
          isNull(invites.revokedAt),
          gt(invites.expiresAt, new Date()),
          lt(invites.usedCount, invites.maxUses),
        ),
      )
      .returning({ id: invites.id });

    if (claimed.length === 0) {
      throw conflict('This invitation is no longer available. Ask for a new link.');
    }

    await tx
      .insert(hubMembers)
      .values({ hubId: row.hubId, userId, membershipStatus: 'active' })
      .onConflictDoUpdate({
        target: [hubMembers.hubId, hubMembers.userId],
        set: { membershipStatus: 'active', joinedAt: new Date() },
      });

    const [memberRole] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, row.hubId), eq(hubRoles.key, 'member')))
      .limit(1);
    if (memberRole) {
      await tx
        .insert(memberRoles)
        .values({ hubId: row.hubId, userId, roleId: memberRole.id })
        .onConflictDoNothing();
    }

    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId: row.hubId,
      action: 'invite.accept',
      targetType: 'member',
      targetId: userId,
      metadata: { inviteId: row.id },
    });
  });

  return { hubId: row.hubId, hubName: row.hubName, alreadyMember: false };
}

export async function notifyInviteCreated(
  db: Database,
  hubId: string,
  actorId: string,
): Promise<void> {
  const access = await getHubAccess(db, hubId, actorId);
  if (!access) return;
  await createNotification(db, actorId, 'invite', {
    hubId,
    hubName: access.hub.name,
    text: 'Invitation created.',
  });
}
