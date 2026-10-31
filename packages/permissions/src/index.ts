/**
 * Centralized permission vocabulary and evaluation.
 *
 * This module is intentionally free of database/DOM dependencies so it can be
 * used by the web app, the realtime gateway, tests and background work.
 *
 * Evaluation order (see 03_USERS_ROLES_AND_STORIES.md):
 *   1. banned / suspended  -> deny
 *   2. active membership   -> required for Hub resources
 *   3. immutable owner     -> allow (except transfer-only rules handled by services)
 *   4. role grants         -> union of allows
 *   5. room overrides      -> deny always wins over allow
 */

export const HUB_PERMISSIONS = [
  'hub.view',
  'hub.manage',
  'hub.invite',
  'hub.members.view',
  'hub.members.manage',
  'hub.roles.manage',
  'hub.audit.view',
] as const;

export const ROOM_PERMISSIONS = [
  'room.view',
  'room.create',
  'room.manage',
  'room.delete',
  'room.permissions.manage',
] as const;

export const MESSAGE_PERMISSIONS = [
  'message.read',
  'message.send',
  'message.edit_own',
  'message.delete_own',
  'message.manage',
  'message.react',
  'message.attach',
] as const;

export const MEDIA_PERMISSIONS = [
  'voice.connect',
  'voice.speak',
  'voice.moderate',
  'video.publish',
  'screen.publish',
] as const;

export const SAFETY_PERMISSIONS = [
  'moderation.view',
  'moderation.action',
  'moderation.report',
] as const;

export const PERMISSIONS = [
  ...HUB_PERMISSIONS,
  ...ROOM_PERMISSIONS,
  ...MESSAGE_PERMISSIONS,
  ...MEDIA_PERMISSIONS,
  ...SAFETY_PERMISSIONS,
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_LABELS: Record<Permission, string> = {
  'hub.view': 'View Hub',
  'hub.manage': 'Manage Hub settings',
  'hub.invite': 'Create and revoke invites',
  'hub.members.view': 'View member list',
  'hub.members.manage': 'Kick and manage members',
  'hub.roles.manage': 'Manage roles and permissions',
  'hub.audit.view': 'View audit log',
  'room.view': 'View rooms',
  'room.create': 'Create rooms',
  'room.manage': 'Edit rooms',
  'room.delete': 'Delete rooms',
  'room.permissions.manage': 'Manage room permissions',
  'message.read': 'Read messages',
  'message.send': 'Send messages',
  'message.edit_own': 'Edit own messages',
  'message.delete_own': 'Delete own messages',
  'message.manage': 'Manage any message',
  'message.react': 'Add reactions',
  'message.attach': 'Attach files',
  'voice.connect': 'Join voice rooms',
  'voice.speak': 'Speak in voice rooms',
  'voice.moderate': 'Moderate voice rooms',
  'video.publish': 'Publish camera',
  'screen.publish': 'Share screen',
  'moderation.view': 'View reports',
  'moderation.action': 'Take moderation action',
  'moderation.report': 'Report content',
};

export const PERMISSION_GROUPS: ReadonlyArray<{
  key: string;
  label: string;
  permissions: readonly Permission[];
}> = [
  { key: 'hub', label: 'Hub', permissions: HUB_PERMISSIONS },
  { key: 'rooms', label: 'Rooms', permissions: ROOM_PERMISSIONS },
  { key: 'messages', label: 'Messages', permissions: MESSAGE_PERMISSIONS },
  { key: 'media', label: 'Voice & video', permissions: MEDIA_PERMISSIONS },
  { key: 'safety', label: 'Moderation', permissions: SAFETY_PERMISSIONS },
];

const MEMBER_BASE: Permission[] = [
  'hub.view',
  'hub.members.view',
  'room.view',
  'message.read',
  'message.send',
  'message.edit_own',
  'message.delete_own',
  'message.react',
  'voice.connect',
  'voice.speak',
  'video.publish',
  'screen.publish',
  'moderation.report',
];

const MODERATOR_EXTRA: Permission[] = [
  'hub.invite',
  'message.manage',
  'moderation.view',
  'moderation.action',
  'hub.audit.view',
  'voice.moderate',
  'room.create',
];

const ADMIN_EXTRA: Permission[] = [
  'hub.manage',
  'hub.members.manage',
  'hub.roles.manage',
  'room.manage',
  'room.delete',
  'room.permissions.manage',
];

const GUEST_BASE: Permission[] = ['hub.view', 'room.view', 'message.read'];

export interface RoleTemplate {
  key: 'owner' | 'admin' | 'moderator' | 'member' | 'guest';
  name: string;
  priority: number;
  color: string;
  permissions: Permission[];
}

export const SYSTEM_ROLE_TEMPLATES: readonly RoleTemplate[] = [
  {
    key: 'owner',
    name: 'Owner',
    priority: 100,
    color: 'accent',
    // Owner is evaluated as an implicit bypass; the explicit list keeps the
    // role editor honest when displaying an owner role.
    permissions: [...PERMISSIONS],
  },
  {
    key: 'admin',
    name: 'Admin',
    priority: 80,
    color: 'warning',
    permissions: [...MEMBER_BASE, ...MODERATOR_EXTRA, ...ADMIN_EXTRA],
  },
  {
    key: 'moderator',
    name: 'Moderator',
    priority: 60,
    color: 'success',
    permissions: [...MEMBER_BASE, ...MODERATOR_EXTRA],
  },
  {
    key: 'member',
    name: 'Member',
    priority: 20,
    color: 'muted',
    permissions: [...MEMBER_BASE],
  },
  {
    key: 'guest',
    name: 'Guest',
    priority: 10,
    color: 'muted',
    permissions: [...GUEST_BASE],
  },
];

export type PermissionEffect = 'allow' | 'deny';
export type OverrideSubject = 'role' | 'user';

export interface RoleGrant {
  roleId: string;
  rolePriority: number;
  permission: string;
  effect: PermissionEffect;
}

export interface RoomOverride {
  subjectType: OverrideSubject;
  subjectId: string;
  permission: string;
  effect: PermissionEffect;
}

export interface PolicySubject {
  userId: string;
  isOwner: boolean;
  isMember: boolean;
  isBanned: boolean;
  roleIds: string[];
  grants: RoleGrant[];
}

export interface EvaluationContext {
  overrides?: RoomOverride[];
}

/**
 * Evaluate a single permission for a subject, optionally in a room context.
 * Deny always wins, including over an owner grant? No: ownership is immutable
 * and cannot be revoked by room overrides (documented rule 3).
 */
export function hasPermission(
  permission: Permission | string,
  subject: PolicySubject,
  context: EvaluationContext = {},
): boolean {
  if (subject.isBanned) return false;
  if (!subject.isMember) return false;
  if (subject.isOwner) return true;

  let allowed = subject.grants.some(
    (grant) => grant.permission === permission && grant.effect === 'allow',
  );

  const applicable = (context.overrides ?? []).filter(
    (override) =>
      override.permission === permission &&
      ((override.subjectType === 'user' && override.subjectId === subject.userId) ||
        (override.subjectType === 'role' && subject.roleIds.includes(override.subjectId))),
  );

  if (applicable.some((override) => override.effect === 'deny')) return false;
  if (applicable.some((override) => override.effect === 'allow')) allowed = true;
  return allowed;
}

/** All permissions a subject effectively holds (room overrides supported). */
export function resolvePermissions(
  subject: PolicySubject,
  context: EvaluationContext = {},
): Set<Permission> {
  const result = new Set<Permission>();
  if (subject.isBanned || !subject.isMember) return result;
  if (subject.isOwner) return new Set(PERMISSIONS);
  for (const permission of PERMISSIONS) {
    if (hasPermission(permission, subject, context)) result.add(permission);
  }
  return result;
}

/**
 * Role editing guard: an actor can never grant a permission they do not hold,
 * and can never create/modify a role at or above their own highest priority.
 */
export function canManageRole(input: {
  actorIsOwner: boolean;
  actorMaxPriority: number;
  actorPermissions: ReadonlySet<Permission>;
  targetPriority: number;
  desiredPermissions: readonly Permission[];
}): { ok: true } | { ok: false; reason: string } {
  if (input.actorIsOwner) return { ok: true };
  if (input.targetPriority >= input.actorMaxPriority) {
    return { ok: false, reason: 'You cannot manage a role at or above your own level.' };
  }
  const escalation = input.desiredPermissions.find(
    (permission) => !input.actorPermissions.has(permission),
  );
  if (escalation) {
    return {
      ok: false,
      reason: `You cannot grant "${escalation}" because you do not hold it.`,
    };
  }
  return { ok: true };
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

export const PRESENCE_STATES = ['online', 'away', 'invisible'] as const;
export type PresenceState = (typeof PRESENCE_STATES)[number];
