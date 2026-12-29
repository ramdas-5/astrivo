import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  categories,
  hubMembers,
  hubRoles,
  hubs,
  memberRoles,
  rolePermissions,
  rooms,
  type Database,
} from '@astrivo/database';
import type { HubSummaryDto, HubVisibility } from '@astrivo/contracts';
import { SYSTEM_ROLE_TEMPLATES, hasPermission, type Permission } from '@astrivo/permissions';
import { forbidden, conflict, notFound, validation } from '../errors';
import { getHubAccess, requireHubAccess, type HubAccess } from '../access';
import { recordAudit } from './audit';

export interface CreateHubInput {
  name: string;
  description?: string;
  visibility?: HubVisibility;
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

/** Escape LIKE wildcards so a search matches the user's text literally. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export async function listHubs(db: Database, userId: string): Promise<HubSummaryDto[]> {
  const rows = await db
    .select({
      id: hubs.id,
      name: hubs.name,
      slug: hubs.slug,
      description: hubs.description,
      iconKey: hubs.iconKey,
      visibility: hubs.visibility,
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
    iconKey: row.iconKey,
    visibility: row.visibility,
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
        visibility: input.visibility ?? 'private',
      })
      .returning({ id: hubs.id });
    if (!hub) throw new Error('Failed to create Hub');

    await tx.insert(hubMembers).values({
      hubId: hub.id,
      userId,
      membershipStatus: 'active',
    });

    // Batch role, permission and category inserts instead of one round trip
    // per template row (the previous loop issued ~15 sequential queries).
    const insertedRoles = await tx
      .insert(hubRoles)
      .values(
        SYSTEM_ROLE_TEMPLATES.map((template) => ({
          hubId: hub.id,
          key: template.key,
          name: template.name,
          priority: template.priority,
          isSystem: true,
          color: template.color,
        })),
      )
      .returning({ id: hubRoles.id, key: hubRoles.key });

    const roleIds = new Map(insertedRoles.map((role) => [role.key, role.id]));
    const permissionRows = SYSTEM_ROLE_TEMPLATES.flatMap((template) => {
      const roleId = roleIds.get(template.key);
      if (!roleId) return [];
      return template.permissions.map((permission) => ({
        roleId,
        permissionKey: permission,
        effect: 'allow' as const,
      }));
    });
    if (permissionRows.length > 0) {
      await tx.insert(rolePermissions).values(permissionRows);
    }

    const ownerRoleId = roleIds.get('owner');
    if (ownerRoleId) {
      await tx.insert(memberRoles).values({ hubId: hub.id, userId, roleId: ownerRoleId });
    }

    const insertedCategories = await tx
      .insert(categories)
      .values([
        { hubId: hub.id, name: 'Text rooms', sortIndex: 0 },
        { hubId: hub.id, name: 'Voice rooms', sortIndex: 1 },
      ])
      .returning({ id: categories.id, sortIndex: categories.sortIndex });
    const textCategoryId = insertedCategories.find((category) => category.sortIndex === 0)?.id ?? null;
    const voiceCategoryId = insertedCategories.find((category) => category.sortIndex === 1)?.id ?? null;

    await tx.insert(rooms).values([
      {
        hubId: hub.id,
        categoryId: textCategoryId,
        kind: 'text',
        name: 'general',
        topic: `Welcome to ${input.name.trim()}`,
        sortIndex: 0,
      },
      {
        hubId: hub.id,
        categoryId: voiceCategoryId,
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
    });

    return hub.id;
  });

  return {
    id: hubId,
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    iconKey: 'orbit',
    visibility: input.visibility ?? 'private',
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
  input: { name?: string; description?: string | null; visibility?: HubVisibility },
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

export async function leaveHub(db: Database, hubId: string, userId: string): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  if (!access) throw notFound('That Hub could not be found.');
  if (access.isOwner) {
    throw conflict('The Hub owner cannot leave their own Hub.');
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
