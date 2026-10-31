import { setMessageReaction } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ messageId: string; key: string }>(
  async (_request, { user, params }) => {
    const key = decodeURIComponent(params.key);
    return setMessageReaction(db(), params.messageId, user.id, key, false);
  },
);
