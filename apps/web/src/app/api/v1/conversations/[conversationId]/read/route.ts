import { z } from 'zod';
import { markConversationRead } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ conversationId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, z.object({ seq: z.number().int().min(0) }));
    await markConversationRead(db(), params.conversationId, user.id, input.seq);
    return { read: true };
  },
);
