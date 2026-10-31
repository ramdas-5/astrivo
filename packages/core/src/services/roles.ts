import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { hubRoles, memberRoles, rolePermissions, type Database } from '@astrivo/database';
import {
  canManageRole,
  isPermission,
  type Permission,
} from '@astrivo/permissions';
import { conflict, forbidden, notFound, validation } from '../errors';
import { getHubAccess, requireHubAccess } from '../access';
import { recordAudit } from './audit';

export interface RoleWithPermissions {
  id: string;
  key: string;
  name: string;
  priority: number;
  isSystem: boolean;
  color: string;
  permissions: Permission[];
}

export async function listRoles(
  db: Database,
  hubId: string,
  userId: string,
): Promise<RoleWithPermissions[]> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.view');

  const roles = await db
    .select({
      id: hubRoles.id,
      key: hubRoles.key,
      name: hubRoles.name,
      priority: hubRoles.priority,
      isSystem: hubRoles.isSystem,
      color: hubRoles.color,
    })
    .from(hubRoles)
    .where(eq(hubRoles.hubId, hubId))
    .orderBy(desc(hubRoles.priority));

  const permissions =
    roles.length > 0
      ? await db
          .select({
            roleId: rolePermissions.roleId,
            permission: rolePermissions.permissionKey,
            effect: rolePermissions.effect,
          })
          .from(rolePermissions)
          .where(
            inArray(
              rolePermissions.roleId,
              roles.map((role) => role.id),
            ),
          )
      : [];

  return roles.map((role) => ({
    ...role,
    permissions: permissions
      .filter(
        (permission) =>
          permission.roleId === role.id &&
          permission.effect === 'allow' &&
          isPermission(permission.permission),
      )
      .map((permission) => permission.permission as Permission),
  }));
}

function validatePermissions(input: string[]): Permission[] {
  const invalid = input.filter((permission) => !isPermission(permission));
  if (invalid.length > 0) {
    throw validation('One or more permissions are not recognized.', {
      permissions: invalid.slice(0, 10),
    });
  }
  return [...new Set(input as Permission[])];
}

export async function createRole(
  db: Database,
  hubId: string,
  actorId: string,
  input: { name: string; permissions: string[] },
): Promise<RoleWithPermissions> {
  const access = await getHubAccess(db, hubId, actorId);
  requireHubAccess(access, 'hub.roles.manage');

  const desired = validatePermissions(input.permissions);
  const priority = access.isOwner ? 70 : Math.max(10, access.maxPriority - 10);

  const guard = canManageRole({
    actorIsOwner: access.isOwner,
    actorMaxPriority: access.maxPriority,
    actorPermissions: new Set(
      access.subject.grants
        .filter((grant) => grant.effect === 'allow')
        .map((grant) => grant.permission as Permission),
    ),
    targetPriority: priority,
    desiredPermissions: desired,
  });
  if (!guard.ok) throw forbidden(guard.reason);

  const roleId = await db.transaction(async (tx) => {
    const [role] = await tx
      .insert(hubRoles)
      .values({
        hubId,
        key: `custom-${Math.random().toString(36).slice(2, 8)}`,
        name: input.name.trim(),
        priority,
        isSystem: false,
      })
      .returning({ id: hubRoles.id });
    if (!role) throw new Error('Failed to create role');

    if (desired.length > 0) {
      await tx
        .insert(rolePermissions)
        .values(desired.map((permission) => ({ roleId: role.id, permissionKey: permission })));
    }

    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'role.create',
      targetType: 'role',
      targetId: role.id,
      metadata: { priority, permissionCount: desired.length },
    });

    return role.id;
  });

  const roles = await listRoles(db, hubId, actorId);
  const created = roles.find((role) => role.id === roleId);
  if (!created) throw new Error('Failed to load created role');
  return created;
}

export async function updateRole(
  db: Database,
  hubId: string,
  roleId: string,
  actorId: string,
  input: { name?: string; permissions?: string[] },
): Promise<void> {
  const access = await getHubAccess(db, hubId, actorId);
  requireHubAccess(access, 'hub.roles.manage');

  const [role] = await db
    .select({
      id: hubRoles.id,
      hubId: hubRoles.hubId,
      key: hubRoles.key,
      priority: hubRoles.priority,
    })
    .from(hubRoles)
    .where(and(eq(hubRoles.id, roleId), eq(hubRoles.hubId, hubId)))
    .limit(1);
  if (!role) throw notFound('That role could not be found.');
  if (role.key === 'owner') throw forbidden('The owner role cannot be edited.');
  if (!access.isOwner && role.priority >= access.maxPriority) {
    throw forbidden('You cannot edit a role at or above your own level.');
  }

  const desired = input.permissions ? validatePermissions(input.permissions) : undefined;
  if (desired) {
    const guard = canManageRole({
      actorIsOwner: access.isOwner,
      actorMaxPriority: access.maxPriority,
      actorPermissions: new Set(
        access.subject.grants
          .filter((grant) => grant.effect === 'allow')
          .map((grant) => grant.permission as Permission),
      ),
      targetPriority: role.priority,
      desiredPermissions: desired,
    });
    if (!guard.ok) throw forbidden(guard.reason);
  }

  await db.transaction(async (tx) => {
    if (input.name !== undefined) {
      await tx
        .update(hubRoles)
        .set({ name: input.name.trim() })
        .where(eq(hubRoles.id, roleId));
    }
    if (desired) {
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
      if (desired.length > 0) {
        await tx
          .insert(rolePermissions)
          .values(desired.map((permission) => ({ roleId, permissionKey: permission })));
      }
    }
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'role.update',
      targetType: 'role',
      targetId: roleId,
      metadata: { nameChanged: input.name !== undefined, permissionCount: desired?.length },
    });
  });
}

export async function deleteRole(
  db: Database,
  hubId: string,
  roleId: string,
  actorId: string,
): Promise<void> {
  const access = await getHubAccess(db, hubId, actorId);
  requireHubAccess(access, 'hub.roles.manage');

  const [role] = await db
    .select({
      id: hubRoles.id,
      key: hubRoles.key,
      priority: hubRoles.priority,
      isSystem: hubRoles.isSystem,
    })
    .from(hubRoles)
    .where(and(eq(hubRoles.id, roleId), eq(hubRoles.hubId, hubId)))
    .limit(1);
  if (!role) throw notFound('That role could not be found.');
  if (role.isSystem || role.key === 'owner') {
    throw forbidden('Built-in roles cannot be deleted.');
  }
  if (!access.isOwner && role.priority >= access.maxPriority) {
    throw forbidden('You cannot delete a role at or above your own level.');
  }

  await db.transaction(async (tx) => {
    const [fallback] = await tx
      .select({ id: hubRoles.id })
      .from(hubRoles)
      .where(and(eq(hubRoles.hubId, hubId), eq(hubRoles.key, 'member')))
      .limit(1);

    if (fallback) {
      const assigned = await tx
        .select({ userId: memberRoles.userId })
        .from(memberRoles)
        .where(eq(memberRoles.roleId, roleId));
      for (const member of assigned) {
        await tx
          .insert(memberRoles)
          .values({ hubId, userId: member.userId, roleId: fallback.id })
          .onConflictDoNothing();
      }
    }

    await tx.delete(hubRoles).where(eq(hubRoles.id, roleId));
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'role.delete',
      targetType: 'role',
      targetId: roleId,
    });
  });
}

export async function assignMemberRoles(
  db: Database,
  hubId: string,
  targetUserId: string,
  actorId: string,
  roleIds: string[],
): Promise<void> {
  const access = await getHubAccess(db, hubId, actorId);
  requireHubAccess(access, 'hub.roles.manage');

  const target = await getHubAccess(db, hubId, targetUserId);
  if (!target || !target.isMember) throw notFound('That member could not be found.');
  if (target.isOwner) throw forbidden("The Hub owner's roles cannot be changed.");
  if (!access.isOwner && target.maxPriority >= access.maxPriority) {
    throw forbidden('You cannot change roles for a member at or above your own level.');
  }

  const roles = await db
    .select({ id: hubRoles.id, priority: hubRoles.priority, key: hubRoles.key })
    .from(hubRoles)
    .where(and(eq(hubRoles.hubId, hubId), inArray(hubRoles.id, roleIds)));

  if (roles.length !== new Set(roleIds).size) {
    throw validation('One or more roles do not belong to this Hub.');
  }
  if (!access.isOwner) {
    const tooHigh = roles.find((role) => role.priority >= access.maxPriority);
    if (tooHigh) throw forbidden('You cannot assign a role at or above your own level.');
  }
  if (roles.some((role) => role.key === 'owner')) {
    throw forbidden('Ownership must be transferred explicitly.');
  }
  if (roles.length === 0) throw conflict('Choose at least one role.');

  await db.transaction(async (tx) => {
    await tx
      .delete(memberRoles)
      .where(and(eq(memberRoles.hubId, hubId), eq(memberRoles.userId, targetUserId)));
    await tx.insert(memberRoles).values(
      roles.map((role) => ({ hubId, userId: targetUserId, roleId: role.id })),
    );
    await recordAudit(tx as unknown as Database, {
      actorId,
      hubId,
      action: 'member.roles.update',
      targetType: 'member',
      targetId: targetUserId,
      metadata: { roleIds: roles.map((role) => role.id) },
    });
  });
}
