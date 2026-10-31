import { and, eq, gt, inArray, isNull, or } from 'drizzle-orm';
import {
  type Database,
  hubBans,
  hubMembers,
  hubRoles,
  hubs,
  memberRoles,
  rolePermissions,
  roomPermissionOverrides,
  rooms,
  hubTimeouts,
} from '@astrivo/database';
import {
  hasPermission,
  type Permission,
  type PolicySubject,
  type RoleGrant,
  type RoomOverride,
} from '@astrivo/permissions';
import { forbidden, notFound } from './errors';

export type MembershipStatus = 'active' | 'left' | 'kicked' | 'banned';

export interface RoleSummary {
  id: string;
  key: string;
  name: string;
  priority: number;
  color: string;
}

export interface HubAccess {
  hub: {
    id: string;
    ownerId: string;
    name: string;
    slug: string;
    description: string | null;
    visibility: 'private' | 'public';
    iconKey: string;
  };
  membershipStatus: MembershipStatus | null;
  isMember: boolean;
  isOwner: boolean;
  isBanned: boolean;
  roles: RoleSummary[];
  maxPriority: number;
  timeoutUntil: Date | null;
  subject: PolicySubject;
}

const membershipValues: MembershipStatus[] = ['active', 'left', 'kicked', 'banned'];

function normalizeStatus(value: string | null | undefined): MembershipStatus | null {
  return membershipValues.includes(value as MembershipStatus)
    ? (value as MembershipStatus)
    : null;
}

export async function getHubAccess(
  db: Database,
  hubId: string,
  userId: string,
): Promise<HubAccess | null> {
  const [hub] = await db
    .select({
      id: hubs.id,
      ownerId: hubs.ownerId,
      name: hubs.name,
      slug: hubs.slug,
      description: hubs.description,
      visibility: hubs.visibility,
      iconKey: hubs.iconKey,
    })
    .from(hubs)
    .where(and(eq(hubs.id, hubId), isNull(hubs.deletedAt)))
    .limit(1);

  if (!hub) return null;

  const [membership] = await db
    .select({ status: hubMembers.membershipStatus })
    .from(hubMembers)
    .where(and(eq(hubMembers.hubId, hubId), eq(hubMembers.userId, userId)))
    .limit(1);

  const [ban] = await db
    .select({ id: hubBans.id })
    .from(hubBans)
    .where(
      and(
        eq(hubBans.hubId, hubId),
        eq(hubBans.userId, userId),
        or(isNull(hubBans.expiresAt), gt(hubBans.expiresAt, new Date())),
      ),
    )
    .limit(1);

  const membershipStatus = normalizeStatus(membership?.status);
  const isMember = membershipStatus === 'active';
  const isOwner = hub.ownerId === userId;
  const isBanned = Boolean(ban) || membershipStatus === 'banned';

  const roleRows = isMember
    ? await db
        .select({
          id: hubRoles.id,
          key: hubRoles.key,
          name: hubRoles.name,
          priority: hubRoles.priority,
          color: hubRoles.color,
        })
        .from(memberRoles)
        .innerJoin(hubRoles, eq(memberRoles.roleId, hubRoles.id))
        .where(
          and(
            eq(memberRoles.hubId, hubId),
            eq(memberRoles.userId, userId),
            eq(hubRoles.hubId, hubId),
          ),
        )
    : [];

  const roleIds = roleRows.map((role) => role.id);
  const grants: RoleGrant[] =
    roleIds.length > 0
      ? (
          await db
            .select({
              roleId: rolePermissions.roleId,
              permission: rolePermissions.permissionKey,
              effect: rolePermissions.effect,
            })
            .from(rolePermissions)
            .where(inArray(rolePermissions.roleId, roleIds))
        ).map((row) => ({
          roleId: row.roleId,
          rolePriority: roleRows.find((role) => role.id === row.roleId)?.priority ?? 0,
          permission: row.permission,
          effect: row.effect,
        }))
      : [];

  const [timeout] = await db
    .select({ until: hubTimeouts.until })
    .from(hubTimeouts)
    .where(
      and(
        eq(hubTimeouts.hubId, hubId),
        eq(hubTimeouts.userId, userId),
        gt(hubTimeouts.until, new Date()),
      ),
    )
    .orderBy(hubTimeouts.until)
    .limit(1);

  const maxPriority = isOwner
    ? 100
    : roleRows.reduce((max, role) => Math.max(max, role.priority), 0);

  return {
    hub,
    membershipStatus,
    isMember,
    isOwner,
    isBanned,
    roles: roleRows,
    maxPriority,
    timeoutUntil: timeout?.until ?? null,
    subject: {
      userId,
      isOwner,
      isMember,
      isBanned,
      roleIds,
      grants,
    },
  };
}

export function requireHubAccess(
  access: HubAccess | null,
  permission: Permission,
  options: { hideExistence?: boolean } = {},
): asserts access is HubAccess {
  if (!access) throw notFound('That Hub could not be found.');
  if (!access.isMember) {
    throw options.hideExistence === false
      ? forbidden('Join this Hub to continue.')
      : notFound('That Hub could not be found.');
  }
  if (access.isBanned) throw forbidden('You are banned from this Hub.');
  if (!hasPermission(permission, access.subject)) {
    throw forbidden('Your role does not allow that action in this Hub.');
  }
}

export interface RoomRecord {
  id: string;
  hubId: string;
  categoryId: string | null;
  kind: 'text' | 'voice';
  name: string;
  topic: string | null;
  sortIndex: number;
  slowModeSeconds: number;
  archivedAt: Date | null;
}

export interface RoomAccess {
  room: RoomRecord;
  hub: HubAccess;
  overrides: RoomOverride[];
}

export async function getRoomAccess(
  db: Database,
  roomId: string,
  userId: string,
): Promise<RoomAccess | null> {
  const [room] = await db
    .select({
      id: rooms.id,
      hubId: rooms.hubId,
      categoryId: rooms.categoryId,
      kind: rooms.kind,
      name: rooms.name,
      topic: rooms.topic,
      sortIndex: rooms.sortIndex,
      slowModeSeconds: rooms.slowModeSeconds,
      archivedAt: rooms.archivedAt,
    })
    .from(rooms)
    .where(eq(rooms.id, roomId))
    .limit(1);

  if (!room) return null;

  const hub = await getHubAccess(db, room.hubId, userId);
  if (!hub) return null;

  const overrideRows = await db
    .select({
      subjectType: roomPermissionOverrides.subjectType,
      subjectId: roomPermissionOverrides.subjectId,
      permission: roomPermissionOverrides.permissionKey,
      effect: roomPermissionOverrides.effect,
    })
    .from(roomPermissionOverrides)
    .where(eq(roomPermissionOverrides.roomId, roomId));

  return { room, hub, overrides: overrideRows };
}

export function requireRoomPermission(
  access: RoomAccess | null,
  permission: Permission,
  message?: string,
): asserts access is RoomAccess {
  if (!access || access.room.archivedAt) throw notFound('That room could not be found.');
  if (!access.hub.isMember) throw notFound('That room could not be found.');
  if (access.hub.isBanned) throw forbidden('You are banned from this Hub.');
  if (!hasPermission(permission, access.hub.subject, { overrides: access.overrides })) {
    throw forbidden(message ?? "You don't have access to this room.");
  }
}

/** Active send timeout, if any. Used by chat services and the gateway. */
export function timeoutActive(access: HubAccess): boolean {
  return Boolean(access.timeoutUntil && access.timeoutUntil.getTime() > Date.now());
}
