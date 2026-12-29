import { notFound, redirect } from 'next/navigation';
import {
  AppError,
  getRoomAccessWithHub,
  listVoiceParticipants,
  mediaConfigured,
  requireHubAccess,
  requireRoomPermission,
} from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { getHubAccessCached, loadAppShell } from '@/lib/server-data';
import { VoiceRoomView } from '@/components/voice/voice-room';

export const dynamic = 'force-dynamic';

export default async function VoiceRoomPage({
  params,
}: {
  params: Promise<{ hubId: string; roomId: string }>;
}) {
  const { hubId, roomId } = await params;
  const session = await requireSession(`/h/${hubId}/voice/${roomId}`);
  const db = getDb();
  // Hub access and app chrome resolve in parallel without waiting for the
  // Hub layout's sidebar navigation query.
  const [appShell, hubAccess] = await Promise.all([
    loadAppShell(),
    getHubAccessCached(hubId, session.user.id),
  ]);

  let data;
  try {
    requireHubAccess(hubAccess, 'hub.view');
    const access = await getRoomAccessWithHub(db, roomId, hubId, hubAccess);
    if (!access || access.room.archivedAt) notFound();
    requireRoomPermission(access, 'room.view');
    if (access.room.kind === 'text') redirect(`/h/${hubId}/r/${roomId}`);

    const context = { overrides: access.overrides };
    const permissions = {
      connect: hasPermission('voice.connect', access.hub.subject, context),
      speak: hasPermission('voice.speak', access.hub.subject, context),
      camera: hasPermission('video.publish', access.hub.subject, context),
      screen: hasPermission('screen.publish', access.hub.subject, context),
    };
    if (!permissions.connect) notFound();

    const me = appShell.me;
    const participants = await listVoiceParticipants(db, roomId, session.user.id, access);

    data = { access, permissions, me, participants };
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  return (
    <VoiceRoomView
      key={roomId}
      room={data.access.room}
      hub={{ id: data.access.hub.hub.id, name: data.access.hub.hub.name }}
      me={{ id: data.me.id, displayName: data.me.displayName, color: data.me.color }}
      permissions={data.permissions}
      mediaAvailable={mediaConfigured()}
      initialParticipants={data.participants}
    />
  );
}
