import { describe, it, expect } from 'vitest';
import {
  hasPermission,
  resolvePermissions,
  canManageRole,
  isPermission,
  PERMISSIONS,
  type PolicySubject,
  type RoomOverride,
} from '@astrivo/permissions';

describe('Permissions Engine', () => {
  const baseMemberSubject: PolicySubject = {
    userId: 'user-1',
    isOwner: false,
    isMember: true,
    isBanned: false,
    roleIds: ['role-member'],
    grants: [
      { roleId: 'role-member', rolePriority: 20, permission: 'hub.view', effect: 'allow' },
      { roleId: 'role-member', rolePriority: 20, permission: 'room.view', effect: 'allow' },
      { roleId: 'role-member', rolePriority: 20, permission: 'message.send', effect: 'allow' },
      { roleId: 'role-member', rolePriority: 20, permission: 'message.read', effect: 'allow' },
    ],
  };

  it('allows owner to bypass all standard permission checks', () => {
    const ownerSubject: PolicySubject = {
      ...baseMemberSubject,
      isOwner: true,
      grants: [],
    };

    expect(hasPermission('hub.manage', ownerSubject)).toBe(true);
    expect(hasPermission('hub.roles.manage', ownerSubject)).toBe(true);
    expect(hasPermission('room.delete', ownerSubject)).toBe(true);

    const all = resolvePermissions(ownerSubject);
    expect(all.size).toBe(PERMISSIONS.length);
  });

  it('denies all permissions to banned users, even if they have grants or owner flag', () => {
    const bannedSubject: PolicySubject = {
      ...baseMemberSubject,
      isOwner: true,
      isBanned: true,
    };

    expect(hasPermission('room.view', bannedSubject)).toBe(false);
    expect(hasPermission('message.send', bannedSubject)).toBe(false);
    expect(resolvePermissions(bannedSubject).size).toBe(0);
  });

  it('denies permissions to non-members', () => {
    const nonMember: PolicySubject = {
      ...baseMemberSubject,
      isMember: false,
    };

    expect(hasPermission('room.view', nonMember)).toBe(false);
    expect(hasPermission('message.send', nonMember)).toBe(false);
    expect(resolvePermissions(nonMember).size).toBe(0);
  });

  it('evaluates role grants correctly for regular members', () => {
    expect(hasPermission('room.view', baseMemberSubject)).toBe(true);
    expect(hasPermission('message.send', baseMemberSubject)).toBe(true);
    expect(hasPermission('hub.manage', baseMemberSubject)).toBe(false);
    expect(hasPermission('room.delete', baseMemberSubject)).toBe(false);
  });

  it('enforces room overrides: deny always wins over allow', () => {
    const denyOverride: RoomOverride = {
      subjectType: 'user',
      subjectId: 'user-1',
      permission: 'message.send',
      effect: 'deny',
    };

    // User normally has message.send, but in this room they are denied
    expect(
      hasPermission('message.send', baseMemberSubject, {
        overrides: [denyOverride],
      }),
    ).toBe(false);

    // If both an allow and deny override exist for the same subject/permission, deny still wins
    const allowOverride: RoomOverride = {
      subjectType: 'role',
      subjectId: 'role-member',
      permission: 'message.send',
      effect: 'allow',
    };

    expect(
      hasPermission('message.send', baseMemberSubject, {
        overrides: [allowOverride, denyOverride],
      }),
    ).toBe(false);
  });

  it('enforces room overrides: allow grants permissions not held globally', () => {
    const allowRoomView: RoomOverride = {
      subjectType: 'user',
      subjectId: 'user-1',
      permission: 'room.manage',
      effect: 'allow',
    };

    // Member doesn't have room.manage globally
    expect(hasPermission('room.manage', baseMemberSubject)).toBe(false);

    // But with allow override in this room, they have room.manage
    expect(
      hasPermission('room.manage', baseMemberSubject, {
        overrides: [allowRoomView],
      }),
    ).toBe(true);
  });

  it('prevents privilege escalation when creating or modifying roles', () => {
    const actorPermissions = new Set([
      'hub.view',
      'hub.roles.manage',
      'room.view',
      'message.send',
    ] as const);

    // Actor with priority 50 cannot create or edit a role with priority 50 or higher
    const equalLevel = canManageRole({
      actorIsOwner: false,
      actorMaxPriority: 50,
      actorPermissions,
      targetPriority: 50,
      desiredPermissions: ['room.view'],
    });
    expect(equalLevel.ok).toBe(false);

    const higherLevel = canManageRole({
      actorIsOwner: false,
      actorMaxPriority: 50,
      actorPermissions,
      targetPriority: 80,
      desiredPermissions: ['room.view'],
    });
    expect(higherLevel.ok).toBe(false);

    // Actor cannot grant permissions they do not hold
    const escalation = canManageRole({
      actorIsOwner: false,
      actorMaxPriority: 50,
      actorPermissions,
      targetPriority: 30,
      desiredPermissions: ['room.view', 'hub.manage'], // does not have hub.manage
    });
    expect(escalation.ok).toBe(false);

    // Valid role management succeeds
    const valid = canManageRole({
      actorIsOwner: false,
      actorMaxPriority: 50,
      actorPermissions,
      targetPriority: 30,
      desiredPermissions: ['room.view', 'message.send'],
    });
    expect(valid.ok).toBe(true);

    // Owner can manage any priority and grant any permissions
    const ownerAllowed = canManageRole({
      actorIsOwner: true,
      actorMaxPriority: 100,
      actorPermissions: new Set(),
      targetPriority: 99,
      desiredPermissions: ['hub.manage', 'room.delete'],
    });
    expect(ownerAllowed.ok).toBe(true);
  });

  it('validates permission string recognition', () => {
    expect(isPermission('room.view')).toBe(true);
    expect(isPermission('message.send')).toBe(true);
    expect(isPermission('invalid.permission')).toBe(false);
    expect(isPermission('')).toBe(false);
  });
});
