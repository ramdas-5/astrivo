import { deleteRoomMessage, editRoomMessage } from '@astrivo/core';
import { editMessageSchema } from '@astrivo/contracts';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = defineProtectedRoute<{ messageId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, editMessageSchema);
    return editRoomMessage(db(), params.messageId, user.id, input.body);
  },
);

export const DELETE = defineProtectedRoute<{ messageId: string }>(
  async (_request, { user, params }) => {
    return deleteRoomMessage(db(), params.messageId, user.id);
  },
);
