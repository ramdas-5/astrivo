import { sql } from 'drizzle-orm';
import type { Database } from '@astrivo/database';
import type { HubVisibility } from '@astrivo/contracts';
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
    visibility: HubVisibility;
    iconKey: string;
  };
  membershipStatus: MembershipStatus | null;
  isMember: boolean;
  isOwner: boolean;
  isBanned: boolean;
  roles: RoleSummary[];
  maxPriority: number;
  memberCount: number;
  subject: PolicySubject;
}

const membershipValues: MembershipStatus[] = ['active', 'left', 'kicked', 'banned'];

function normalizeStatus(value: string | null | undefined): MembershipStatus | null {
  return membershipValues.includes(value as MembershipStatus)
    ? (value as MembershipStatus)
    : null;
}

type GrantRow = {
  roleId: string;
  permission: string;
  effect: 'allow' | 'deny';
};

type HubAccessRow = {
  hub_id: string;
  owner_id: string;
  hub_name: string;
  slug: string;
  hub_description: string | null;
  hub_visibility: string;
  icon_key: string;
  membership_status: string | null;
  has_ban: boolean;
  roles: RoleSummary[] | null;
  grants: GrantRow[] | null;
  member_count: number;
};

/**
 * One SQL fragment resolves the Hub, the viewer's membership, active ban,
 * roles, role grants and active member count in a single round trip. Remote
 * PostgreSQL (e.g. Neon) makes every extra round trip expensive, so access
 * checks must not fan out into sequential lookups.
 */
function hubAccessColumns(userId: string) {
  return sql`
    h.id AS hub_id,
    h.owner_id,
    h.name AS hub_name,
    h.slug,
    h.description AS hub_description,
    h.visibility::text AS hub_visibility,
    h.icon_key,
    (
      SELECT hm.membership_status::text
      FROM hub_members hm
      WHERE hm.hub_id = h.id AND hm.user_id = ${userId}
      LIMIT 1
    ) AS membership_status,
    EXISTS (
      SELECT 1
      FROM hub_bans b
      WHERE b.hub_id = h.id
        AND b.user_id = ${userId}
        AND (b.expires_at IS NULL OR b.expires_at > now())
    ) AS has_ban,
    COALESCE((
      SELECT json_agg(
        json_build_object(
          'id', r.id,
          'key', r.key,
          'name', r.name,
          'priority', r.priority,
          'color', r.color
        )
        ORDER BY r.priority DESC
      )
      FROM hub_roles r
      JOIN member_roles mr ON mr.role_id = r.id AND mr.hub_id = r.hub_id
      WHERE r.hub_id = h.id AND mr.user_id = ${userId}
    ), '[]'::json) AS roles,
    COALESCE((
      SELECT json_agg(
        json_build_object(
          'roleId', rp.role_id,
          'permission', rp.permission_key,
          'effect', rp.effect::text
        )
      )
      FROM role_permissions rp
      JOIN member_roles mr ON mr.role_id = rp.role_id AND mr.hub_id = h.id
      JOIN hub_roles r ON r.id = rp.role_id AND r.hub_id = h.id
      WHERE mr.user_id = ${userId}
    ), '[]'::json) AS grants,
    (
      SELECT count(*)::int
      FROM hub_members hm
      WHERE hm.hub_id = h.id AND hm.membership_status = 'active'
    ) AS member_count
  `;
}

function buildHubAccess(row: HubAccessRow, userId: string): HubAccess {
  const roles = row.roles ?? [];
  const membershipStatus = normalizeStatus(row.membership_status);
  const isMember = membershipStatus === 'active';
  const isOwner = row.owner_id === userId;
  const isBanned = Boolean(row.has_ban) || membershipStatus === 'banned';
  const roleIds = roles.map((role) => role.id);
  const priorityByRole = new Map(roles.map((role) => [role.id, role.priority]));

  const grants: RoleGrant[] = (row.grants ?? []).map((grant) => ({
    roleId: grant.roleId,
    rolePriority: priorityByRole.get(grant.roleId) ?? 0,
    permission: grant.permission as RoleGrant['permission'],
    effect: grant.effect,
  }));

  const maxPriority = isOwner
    ? 100
    : roles.reduce((max, role) => Math.max(max, role.priority), 0);

  return {
    hub: {
      id: row.hub_id,
      ownerId: row.owner_id,
      name: row.hub_name,
      slug: row.slug,
      description: row.hub_description,
      visibility: row.hub_visibility === 'public' ? 'public' : 'private',
      iconKey: row.icon_key,
    },
    membershipStatus,
    isMember,
    isOwner,
    isBanned,
    roles,
    maxPriority,
    memberCount: Number(row.member_count ?? 0),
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

export async function getHubAccess(
  db: Database,
  hubId: string,
  userId: string,
): Promise<HubAccess | null> {
  const result = await db.execute<HubAccessRow>(sql`
    SELECT ${hubAccessColumns(userId)}
    FROM hubs h
    WHERE h.id = ${hubId} AND h.deleted_at IS NULL
    LIMIT 1
  `);
  const row = result.rows[0];
  if (!row) return null;
  return buildHubAccess(row, userId);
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

type RoomAccessRow = HubAccessRow & {
  room_id: string;
  room_hub_id: string;
  category_id: string | null;
  kind: string;
  room_name: string;
  topic: string | null;
  sort_index: number;
  slow_mode_seconds: number;
  archived_at: Date | string | null;
  overrides: RoomOverride[] | null;
};

/** Raw SQL rows may surface timestamps as ISO strings depending on parser configuration. */
function toDateOrNull(value: Date | string | null): Date | null {
  if (value == null) return null;
  return value instanceof Date ? value : new Date(value);
}

function buildRoomAccess(row: RoomAccessRow, userId: string): RoomAccess {
  return {
    room: {
      id: row.room_id,
      hubId: row.room_hub_id,
      categoryId: row.category_id,
      kind: row.kind === 'voice' ? 'voice' : 'text',
      name: row.room_name,
      topic: row.topic,
      sortIndex: Number(row.sort_index),
      slowModeSeconds: Number(row.slow_mode_seconds),
      archivedAt: toDateOrNull(row.archived_at),
    },
    hub: buildHubAccess(row, userId),
    overrides: row.overrides ?? [],
  };
}

const roomOverrideColumns = sql`
  COALESCE((
    SELECT json_agg(
      json_build_object(
        'subjectType', o.subject_type::text,
        'subjectId', o.subject_id,
        'permission', o.permission_key,
        'effect', o.effect::text
      )
    )
    FROM room_permission_overrides o
    WHERE o.room_id = r.id
  ), '[]'::json)
`;

export async function getRoomAccess(
  db: Database,
  roomId: string,
  userId: string,
): Promise<RoomAccess | null> {
  const result = await db.execute<RoomAccessRow>(sql`
    SELECT
      r.id AS room_id,
      r.hub_id AS room_hub_id,
      r.category_id,
      r.kind::text AS kind,
      r.name AS room_name,
      r.topic,
      r.sort_index,
      r.slow_mode_seconds,
      r.archived_at,
      ${roomOverrideColumns} AS overrides,
      ${hubAccessColumns(userId)}
    FROM rooms r
    JOIN hubs h ON h.id = r.hub_id AND h.deleted_at IS NULL
    WHERE r.id = ${roomId}
    LIMIT 1
  `);
  const row = result.rows[0];
  if (!row) return null;
  return buildRoomAccess(row, userId);
}

type RoomWithOverridesRow = {
  id: string;
  hub_id: string;
  category_id: string | null;
  kind: string;
  name: string;
  topic: string | null;
  sort_index: number;
  slow_mode_seconds: number;
  archived_at: Date | string | null;
  overrides: RoomOverride[] | null;
};

/**
 * Builds room access from a Hub access record the caller already resolved.
 * Pages whose Hub layout has loaded access reuse it instead of re-querying the
 * Hub, membership, roles and bans a second time for the same request.
 */
export async function getRoomAccessWithHub(
  db: Database,
  roomId: string,
  hubId: string,
  hub: HubAccess,
): Promise<RoomAccess | null> {
  const result = await db.execute<RoomWithOverridesRow>(sql`
    SELECT
      r.id,
      r.hub_id,
      r.category_id,
      r.kind::text AS kind,
      r.name,
      r.topic,
      r.sort_index,
      r.slow_mode_seconds,
      r.archived_at,
      ${roomOverrideColumns} AS overrides
    FROM rooms r
    WHERE r.id = ${roomId} AND r.hub_id = ${hubId}
    LIMIT 1
  `);
  const row = result.rows[0];
  if (!row) return null;

  return {
    room: {
      id: row.id,
      hubId: row.hub_id,
      categoryId: row.category_id,
      kind: row.kind === 'voice' ? 'voice' : 'text',
      name: row.name,
      topic: row.topic,
      sortIndex: Number(row.sort_index),
      slowModeSeconds: Number(row.slow_mode_seconds),
      archivedAt: toDateOrNull(row.archived_at),
    },
    hub,
    overrides: row.overrides ?? [],
  };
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
