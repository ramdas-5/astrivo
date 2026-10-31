import { and, desc, eq, isNull, sql } from 'drizzle-orm';import {
  categories,
  hubBans,
  hubMembers,
  hubRoles,
  hubs,
  memberRoles,
  rolePermissions,
  rooms,
  type Database,
} from '@astrivo/database';
import type { HubSummaryDto } from '@astrivo/contracts';
import { SYSTEM_ROLE_TEMPLATES, hasPermission, type Permission } from '@astrivo/permissions';
import { forbidden, conflict, notFound, validation } from '../errors';
import { getHubAccess, requireHubAccess, type HubAccess } from '../access';
import { recordAudit } from './audit';

export interface CreateHubInput {
  name: string;
  description?: string;
  visibility: 'private' | 'public';
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

async function uniqueSlug(db: Database, name: string): Promise<string> {
  const base = slugify(name) || 'hub';
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const [existing] = await db
      .select({ id: hubs.id })
      .from(hubs)
      .where(eq(hubs.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `${base}-${Math.random().toString(36).slice(2, 7)}`;
}

const memberCountSql = sql<number>`(
  select count(*)::int from ${hubMembers} hm
  where hm.hub_id = ${hubs.id} and hm.membership_status = 'active'
)`;

const myRoleNameSql = (userId: string) => sql<string | null>`(
  select hr.name from ${memberRoles} mr
  join ${hubRoles} hr on hr.id = mr.role_id
  where mr.hub_id = ${hubs.id} and mr.user_id = ${userId}
  order by hr.priority desc limit 1
)`;

export async function listHubs(db: Database, userId: string): Promise<HubSummaryDto[]> {
  const rows = await db
    .select({
      id: hubs.id,
      name: hubs.name,
      slug: hubs.slug,
      description: hubs.description,
      visibility: hubs.visibility,
      iconKey: hubs.iconKey,
      ownerId: hubs.ownerId,
      memberCount: memberCountSql,
      roleName: myRoleNameSql(userId),
    })
    .from(hubMembers)
    .innerJoin(hubs, eq(hubs.id, hubMembers.hubId))
    .where(
      and(
        eq(hubMembers.userId, userId),
        eq(hubMembers.membershipStatus, 'active'),
        isNull(hubs.deletedAt),
      ),
    )
    .orderBy(desc(hubMembers.joinedAt));

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    visibility: row.visibility,
    iconKey: row.iconKey,
    memberCount: Number(row.memberCount ?? 0),
    isOwner: row.ownerId === userId,
    roleName: row.roleName ?? null,
  }));
}

export async function createHub(
  db: Database,
  userId: string,
  input: CreateHubInput,
): Promise<HubSummaryDto> {
  const slug = await uniqueSlug(db, input.name);

  const hubId = await db.transaction(async (tx) => {
    const [hub] = await tx
      .insert(hubs)
      .values({
        ownerId: userId,
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
        visibility: input.visibility,
      })
      .returning({ id: hubs.id });
    if (!hub) throw new Error('Failed to create Hub');

    await tx.insert(hubMembers).values({
      hubId: hub.id,
      userId,
      membershipStatus: 'active',
    });

    const roleIds = new Map<string, string>();
    for (const template of SYSTEM_ROLE_TEMPLATES) {
      const [role] = await tx
        .insert(hubRoles)
        .values({
          hubId: hub.id,
          key: template.key,
          name: template.name,
          priority: template.priority,
          isSystem: true,
          color: template.color,
        })
        .returning({ id: hubRoles.id });
      if (!role) continue;
      roleIds.set(template.key, role.id);
      if (template.permissions.length > 0) {
        await tx.insert(rolePermissions).values(
          template.permissions.map((permission) => ({
            roleId: role.id,
            permissionKey: permission,
            effect: 'allow' as const,
          })),
        );
      }
    }

    const ownerRoleId = roleIds.get('owner');
    if (ownerRoleId) {
      await tx.insert(memberRoles).values({ hubId: hub.id, userId, roleId: ownerRoleId });
    }

    const [textCategory] = await tx
      .insert(categories)
      .values({ hubId: hub.id, name: 'Text rooms', sortIndex: 0 })
      .returning({ id: categories.id });
    const [voiceCategory] = await tx
      .insert(categories)
      .values({ hubId: hub.id, name: 'Voice rooms', sortIndex: 1 })
      .returning({ id: categories.id });

    await tx.insert(rooms).values([
      {
        hubId: hub.id,
        categoryId: textCategory?.id ?? null,
        kind: 'text',
        name: 'general',
        topic: `Welcome to ${input.name.trim()}`,
        sortIndex: 0,
      },
      {
        hubId: hub.id,
        categoryId: voiceCategory?.id ?? null,
        kind: 'voice',
        name: 'Lounge',
        topic: 'Drop in and talk',
        sortIndex: 0,
      },
    ]);

    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId: hub.id,
      action: 'hub.create',
      targetType: 'hub',
      targetId: hub.id,
      metadata: { visibility: input.visibility },
    });

    return hub.id;
  });

  return {
    id: hubId,
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    visibility: input.visibility,
    iconKey: 'orbit',
    memberCount: 1,
    isOwner: true,
    roleName: 'Owner',
  };
}

export async function getHubOverview(db: Database, hubId: string, userId: string) {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.view');
  return access;
}

export async function updateHub(
  db: Database,
  hubId: string,
  userId: string,
  input: { name?: string; description?: string | null; visibility?: 'private' | 'public' },
): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.manage');

  const values: Record<string, unknown> = { updatedAt: new Date() };
  if (input.name !== undefined) values.name = input.name.trim();
  if (input.description !== undefined) values.description = input.description?.trim() || null;
  if (input.visibility !== undefined) values.visibility = input.visibility;

  await db.update(hubs).set(values).where(eq(hubs.id, hubId));
  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'hub.update',
    targetType: 'hub',
    targetId: hubId,
    metadata: { fields: Object.keys(values).filter((key) => key !== 'updatedAt') },
  });
}

export async function deleteHub(db: Database, hubId: string, userId: string): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  if (!access || !access.isOwner) throw forbidden('Only the Hub owner can delete this Hub.');

  await db
    .update(hubs)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(hubs.id, hubId));
  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'hub.delete',
    targetType: 'hub',
    targetId: hubId,
    metadata: { softDeleted: true },
  });
}

export async function joinPublicHub(
  db: Database,
  hubId: string,
  userId: string,
): Promise<{ hubId: string }> {
  const [hub] = await db
    .select({ id: hubs.id, visibility: hubs.visibility, name: hubs.name })
    .from(hubs)
    .where(and(eq(hubs.id, hubId), isNull(hubs.deletedAt)))
    .limit(1);
  if (!hub) throw notFound('That Hub could not be found.');
  if (hub.visibility !== 'public') {
    throw forbidden('This Hub is invite-only. Ask a member for an invitation link.');
  }

  const [ban] = await db
    .select({ id: hubBans.id })
    .from(hubBans)
    .where(and(eq(hubBans.hubId, hubId), eq(hubBans.userId, userId)))
    .limit(1);
  if (ban) throw forbidden('You cannot join this Hub.');

  await db.transaction(async (tx) => {
    await tx
      .insert(hubMembers)
      .values({ hubId, userId, membershipStatus: 'active' })
      .onConflictDoUpdate({
        target: [hubMembers.hubId, hubMembers.userId],
        set: { membershipStatus: 'active', joinedAt: new Date() },
      });

    const [memberRole] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, hubId), eq(hubRoles.key, 'member')))
      .limit(1);
    if (memberRole) {
      await tx
        .insert(memberRoles)
        .values({ hubId, userId, roleId: memberRole.id })
        .onConflictDoNothing();
    }

    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId,
      action: 'hub.join',
      targetType: 'member',
      targetId: userId,
      metadata: { source: 'public' },
    });
  });

  return { hubId };
}

export async function leaveHub(db: Database, hubId: string, userId: string): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  if (!access) throw notFound('That Hub could not be found.');
  if (access.isOwner) {
    throw conflict('Transfer ownership or delete the Hub before leaving it.');
  }
  if (!access.isMember) throw conflict('You are not an active member of this Hub.');

  await db.transaction(async (tx) => {
    await tx
      .update(hubMembers)
      .set({ membershipStatus: 'left' })
      .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.userId, userId)));
    await tx
      .delete(memberRoles)
      .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, userId)));
    await recordAudit(tx as unknown as Database, {
      actorId: userId,
      hubId,
      action: 'hub.leave',
      targetType: 'member',
      targetId: userId,
    });
  });
}

export async function listPublicHubs(db: Database, limit = 24) {
  const rows = await db
    .select({
      id: hubs.id,
      name: hubs.name,
      slug: hubs.slug,
      description: hubs.description,
      iconKey: hubs.iconKey,
      memberCount: memberCountSql,
      createdAt: hubs.createdAt,
    })
    .from(hubs)
    .where(and(eq(hubs.visibility, 'public'), isNull(hubs.deletedAt)))
    .orderBy(desc(hubs.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    iconKey: row.iconKey,
    memberCount: Number(row.memberCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function assertHubPermission(
  db: Database,
  hubId: string,
  userId: string,
  permission: Permission,
): Promise<HubAccess> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, permission);
  return access;
}

export function ensureName(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length < 2) throw validation('Enter a longer name.');
  return trimmed;
}

/** Active member count for Hub chrome. Read-only and Hub-scoped. */
export async function getHubMemberCount(db: Database, hubId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.membershipStatus, 'active')));
  return Number(row?.count ?? 0);
}
