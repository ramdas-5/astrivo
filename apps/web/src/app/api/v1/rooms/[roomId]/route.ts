import { updateRoomSchema } from '@astrivo/contracts';
import { deleteRoom, getRoomSummary, updateRoom } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ roomId: string }>(async (_request, { user, params }) => {
  const access = await getRoomSummary(db(), params.roomId, user.id);
  const context = { overrides: access.overrides };
  return {
    room: access.room,
    hub: {
      id: access.hub.hub.id,
      name: access.hub.hub.name,
      slug: access.hub.hub.slug,
      visibility: access.hub.hub.visibility,
    },
    permissions: {
      send: hasPermission('message.send', access.hub.subject, context),
      read: hasPermission('message.read', access.hub.subject, context),
      react: hasPermission('message.react', access.hub.subject, context),
      manage: hasPermission('room.manage', access.hub.subject, context),
      voiceConnect: hasPermission('voice.connect', access.hub.subject, context),
      voiceSpeak: hasPermission('voice.speak', access.hub.subject, context),
      videoPublish: hasPermission('video.publish', access.hub.subject, context),
      screenPublish: hasPermission('screen.publish', access.hub.subject, context),
    },
    timeoutUntil: access.hub.timeoutUntil?.toISOString() ?? null,
  };
});

export const PATCH = defineProtectedRoute<{ roomId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, updateRoomSchema);
  return updateRoom(db(), params.roomId, user.id, input);
});

export const DELETE = defineProtectedRoute<{ roomId: string }>(async (_request, { user, params }) => {
  await deleteRoom(db(), params.roomId, user.id);
  return { deleted: true };
});
