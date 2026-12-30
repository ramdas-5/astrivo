import { markConversationReadSchema } from '@astrivo/contracts';
import { markConversationRead } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ conversationId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, markConversationReadSchema);
    await markConversationRead(db(), params.conversationId, user.id, input.messageSeq);
    return { applied: true };
  },
);
