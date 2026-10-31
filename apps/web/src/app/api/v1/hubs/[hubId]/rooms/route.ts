import { createRoomSchema } from '@astrivo/contracts';
import { createRoom, getRoomNavigation } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  return getRoomNavigation(db(), params.hubId, user.id);
});

export const POST = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, createRoomSchema);
  return createRoom(db(), params.hubId, user.id, input);
});
