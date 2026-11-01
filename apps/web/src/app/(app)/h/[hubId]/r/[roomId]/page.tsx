import { notFound, redirect } from 'next/navigation';
import {
  AppError,
  getRoomAccessWithHub,
  listRoomMessages,
  requireRoomPermission,
} from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { getDb } from '@astrivo/database';
import { loadAppShell, loadHubShell } from '@/lib/server-data';
import { RoomView } from '@/components/chat/room-view';

export const dynamic = 'force-dynamic';

export default async function TextRoomPage({
  params,
}: {
  params: Promise<{ hubId: string; roomId: string }>;
}) {
  const { hubId, roomId } = await params;
  // Both loaders are request-cached: the Hub layout already resolved this Hub
  // access and the app layout already loaded the viewer's profile.
  const [hubShell, appShell] = await Promise.all([loadHubShell(hubId), loadAppShell()]);
  if (!hubShell.ok) notFound();

  const db = getDb();
  const session = hubShell.data.session;

  let data;
  try {
    const access = await getRoomAccessWithHub(db, roomId, hubId, hubShell.data.hubAccess);
    if (!access || access.room.archivedAt) notFound();
    requireRoomPermission(access, 'room.view');
    if (access.room.kind === 'voice') redirect(`/h/${hubId}/voice/${roomId}`);

    const context = { overrides: access.overrides };
    const permissions = {
      read: hasPermission('message.read', access.hub.subject, context),
      send: hasPermission('message.send', access.hub.subject, context),
      react: hasPermission('message.react', access.hub.subject, context),
      editOwn: hasPermission('message.edit_own', access.hub.subject, context),
      deleteOwn: hasPermission('message.delete_own', access.hub.subject, context),
      manage: hasPermission('message.manage', access.hub.subject, context),
      report: hasPermission('moderation.report', access.hub.subject, context),
    };
    if (!permissions.read) notFound();

    // Access is already proven above, so the history read can skip its own
    // Hub/role lookup.
    const history = await listRoomMessages(db, {
      userId: session.user.id,
      roomId,
      limit: 50,
      access,
    });

    data = { access, permissions, history, me: appShell.me };
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  return (
    <RoomView
      room={data.access.room}
      hub={{ id: data.access.hub.hub.id, name: data.access.hub.hub.name }}
      me={{
        id: data.me.id,
        displayName: data.me.displayName,
        username: data.me.username,
        color: data.me.color,
      }}
      permissions={data.permissions}
      initialMessages={data.history.messages}
      initialCursor={data.history.nextCursor}
      initialHasMore={data.history.hasMore}
      timeoutUntil={data.access.hub.timeoutUntil?.toISOString() ?? null}
      compact={data.me.preferences.messageDensity === 'compact'}
    />
  );
}
