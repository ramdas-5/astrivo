import { reactionSchema } from '@astrivo/contracts';
import { setMessageReaction } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ messageId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, reactionSchema);
    return setMessageReaction(db(), params.messageId, user.id, input.key, input.enabled);
  },
);
