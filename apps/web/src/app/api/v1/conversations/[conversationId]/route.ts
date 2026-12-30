import { getConversation } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ conversationId: string }>(async (_request, { user, params }) => {
  const conversation = await getConversation(db(), params.conversationId, user.id);
  return { conversation };
});
