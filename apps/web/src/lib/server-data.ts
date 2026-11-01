import { cache } from 'react';
import { requireSession } from '@/lib/session';
import {
  AppError,
  countUnseenNotifications,
  featureFlags,
  getHubMemberCount,
  getHubOverview,
  getMe,
  getRoomNavigation,
  listConversations,
  listHubs,
  type HubAccess,
} from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { getDb } from '@astrivo/database';

/**
 * Request-scoped app chrome. The layout and any page that also needs the
 * viewer's Hubs or conversations share one set of queries.
 */
export const loadAppShell = cache(async (nextPath?: string) => {
  const session = await requireSession(nextPath);
  const db = getDb();
  const [me, hubs, conversations, unseen] = await Promise.all([
    getMe(db, session.user.id),
    listHubs(db, session.user.id),
    featureFlags().dm ? listConversations(db, session.user.id) : Promise.resolve([]),
    countUnseenNotifications(db, session.user.id),
  ]);

  return {
    session,
    me,
    hubs,
    conversations,
    unseen,
    flags: featureFlags(),
  };
});

export type AppShellData = Awaited<ReturnType<typeof loadAppShell>>;

export type HubShellResult =
  | { ok: true; data: HubShellData }
  | { ok: false; reason: 'forbidden' | 'missing'; message: string };

export interface HubShellData {
  session: Awaited<ReturnType<typeof requireSession>>;
  /** Full access record, reuse it for room access instead of re-querying. */
  hubAccess: HubAccess;
  hub: Awaited<ReturnType<typeof getHubOverview>>['hub'];
  roles: Awaited<ReturnType<typeof getHubOverview>>['roles'];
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
    viewAudit: boolean;
    viewModeration: boolean;
    viewReports: boolean;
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
    const overview = await getHubOverview(db, hubId, session.user.id);
    const [navigation, memberCount] = await Promise.all([
      getRoomNavigation(db, hubId, session.user.id),
      getHubMemberCount(db, hubId),
    ]);
    const subject = overview.subject;

    return {
      ok: true,
      data: {
        session,
        hubAccess: overview,
        hub: overview.hub,
        roles: overview.roles,
        isOwner: overview.isOwner,
        memberCount,
        categories: navigation.categories,
        defaultTextRoomId: navigation.defaultTextRoomId,
        permissions: {
          invite: hasPermission('hub.invite', subject),
          manageHub: hasPermission('hub.manage', subject),
          manageRooms: hasPermission('room.create', subject),
          manageRoles: hasPermission('hub.roles.manage', subject),
          manageMembers: hasPermission('hub.members.manage', subject),
          viewMembers: hasPermission('hub.members.view', subject),
          viewAudit: hasPermission('hub.audit.view', subject),
          viewModeration: hasPermission('moderation.view', subject),
          viewReports: hasPermission('moderation.view', subject),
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
