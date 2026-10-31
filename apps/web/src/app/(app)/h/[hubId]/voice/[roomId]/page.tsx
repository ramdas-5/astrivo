import { notFound, redirect } from 'next/navigation';
import { AppError, getMe, getRoomSummary, mediaConfigured } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { VoiceRoomView } from '@/components/voice/voice-room';

export const dynamic = 'force-dynamic';

function isUserTimedOut(until: Date | null): boolean {
  if (!until) return false;
  return until.getTime() > Date.now();
}

export default async function VoiceRoomPage({
  params,
}: {
  params: Promise<{ hubId: string; roomId: string }>;
}) {
  const { hubId, roomId } = await params;
  const session = await requireSession(`/h/${hubId}/voice/${roomId}`);
  const db = getDb();

  let data;
  try {
    const access = await getRoomSummary(db, roomId, session.user.id);
    if (access.room.hubId !== hubId) notFound();
    if (access.room.kind === 'text') redirect(`/h/${hubId}/r/${roomId}`);

    const context = { overrides: access.overrides };
    const permissions = {
      connect: hasPermission('voice.connect', access.hub.subject, context),
      speak: hasPermission('voice.speak', access.hub.subject, context),
      camera: hasPermission('video.publish', access.hub.subject, context),
      screen: hasPermission('screen.publish', access.hub.subject, context),
    };
    if (!permissions.connect) notFound();

    const me = await getMe(db, session.user.id);
    const timedOut = isUserTimedOut(access.hub.timeoutUntil);

    data = { access, permissions, me, timedOut };
  } catch (error) {
    if (error instanceof AppError) notFound();
    throw error;
  }

  return (
    <VoiceRoomView
      room={data.access.room}
      hub={{ id: data.access.hub.hub.id, name: data.access.hub.hub.name }}
      me={{ id: data.me.id, displayName: data.me.displayName, color: data.me.color }}
      permissions={data.permissions}
      mediaAvailable={mediaConfigured()}
      timedOut={data.timedOut}
    />
  );
}
