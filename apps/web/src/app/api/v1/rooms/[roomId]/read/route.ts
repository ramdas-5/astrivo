import { z } from 'zod';
import { markRoomRead } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ roomId: string }>(async (request, { user, params }) => {
  const input = await readJson(
    request,
    z.object({ messageSeq: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) }),
  );
  await markRoomRead(db(), params.roomId, user.id, input.messageSeq);
  return { read: true, messageSeq: input.messageSeq };
});
