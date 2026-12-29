import { cache } from 'react';
import { requireSession } from '@/lib/session';
import {
  AppError,
  getHubAccess,
  getMe,
  getRoomNavigation,
  listHubs,
  requireHubAccess,
  type HubAccess,
} from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { getDb } from '@astrivo/database';

/** Request-scoped profile read shared by the app chrome and settings pages. */
export const getMeCached = cache(async (userId: string) => {
  return getMe(getDb(), userId);
});

/**
 * Request-scoped app chrome. The layout and any page that also needs the
 * viewer's Hubs share one set of queries.
 */
export const loadAppShell = cache(async (nextPath?: string) => {
  const session = await requireSession(nextPath);
  const db = getDb();
  const [me, hubs] = await Promise.all([
    getMeCached(session.user.id),
    listHubs(db, session.user.id),
  ]);

  return { session, me, hubs };
});

export type AppShellData = Awaited<ReturnType<typeof loadAppShell>>;

/**
 * Request-scoped Hub authorization. A Hub layout, its admin layout and the
 * page itself all resolve the same access record, so React's cache keeps this
 * to a single query per render.
 */
export const getHubAccessCached = cache(async (hubId: string, userId: string) => {
  return getHubAccess(getDb(), hubId, userId);
});

export type HubShellResult =
  | { ok: true; data: HubShellData }
  | { ok: false; reason: 'forbidden' | 'missing'; message: string };

export interface HubShellData {
  session: Awaited<ReturnType<typeof requireSession>>;
  /** Full access record, reuse it for room access instead of re-querying. */
  hubAccess: HubAccess;
  hub: HubAccess['hub'];
  roles: HubAccess['roles'];
  isOwner: boolean;
  memberCount: number;
  categories: Awaited<ReturnType<typeof getRoomNavigation>>['categories'];
  defaultTextRoomId: string | null;
  permissions: {
    invite: boolean;
    manageHub: boolean;
    manageRooms: boolean;
    manageRoles: boolean;
    manageMembers: boolean;
    viewMembers: boolean;
  };
}

/**
 * Loads the Hub chrome. A missing Hub and a Hub the viewer cannot see are both
 * reported as unavailable so the UI never confirms a private Hub's existence.
 */
export const loadHubShell = cache(async (hubId: string): Promise<HubShellResult> => {
  const session = await requireSession(`/h/${hubId}`);
  const db = getDb();
  try {
    const access = await getHubAccessCached(hubId, session.user.id);
    requireHubAccess(access, 'hub.view');

    const navigation = await getRoomNavigation(db, hubId, session.user.id, access);
    const subject = access.subject;

    return {
      ok: true,
      data: {
        session,
        hubAccess: access,
        hub: access.hub,
        roles: access.roles,
        isOwner: access.isOwner,
        memberCount: access.memberCount,
        categories: navigation.categories,
        defaultTextRoomId: navigation.defaultTextRoomId,
        permissions: {
          invite: hasPermission('hub.invite', subject),
          manageHub: hasPermission('hub.manage', subject),
          manageRooms: hasPermission('room.create', subject),
          manageRoles: hasPermission('hub.roles.manage', subject),
          manageMembers: hasPermission('hub.members.manage', subject),
          viewMembers: hasPermission('hub.members.view', subject),
        },
      },
    };
  } catch (error) {
    if (error instanceof AppError && error.code === 'NOT_FOUND') {
      return { ok: false, reason: 'missing', message: error.message };
    }
    return {
      ok: false,
      reason: 'forbidden',
      message: 'You do not have access to this Hub.',
    };
  }
});
