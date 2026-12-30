import { createMessageSchema } from '@astrivo/contracts';
import { createRoomMessage, listRoomMessages } from '@astrivo/core';
import {
  db,
  defineProtectedRoute,
  enforceRateLimit,
  readJson,
  readSearchParam,
} from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ roomId: string }>(async (request, { user, params }) => {
  const cursor = readSearchParam(request, 'cursor', 200);
  const limitParam = readSearchParam(request, 'limit', 10);
  const limit = limitParam ? Number(limitParam) : 50;
  return listRoomMessages(db(), {
    userId: user.id,
    roomId: params.roomId,
    cursor: cursor ?? undefined,
    limit: Number.isFinite(limit) ? limit : 50,
  });
});

export const POST = defineProtectedRoute<{ roomId: string }>(async (request, { user, params }) => {
  enforceRateLimit(`message:${user.id}`, 30, 10_000);
  const input = await readJson(request, createMessageSchema);
  const result = await createRoomMessage(db(), {
    userId: user.id,
    roomId: params.roomId,
    clientNonce: input.clientNonce,
    body: input.body,
    attachmentIds: input.attachmentIds,
  });
  return {
    message: result.message,
    clientNonce: input.clientNonce,
    duplicate: !result.created,
  };
});
