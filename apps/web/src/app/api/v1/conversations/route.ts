import { createConversationSchema } from '@astrivo/contracts';
import { listConversations, startDmConversation } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  const conversations = await listConversations(db(), user.id);
  return { conversations };
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`conversation-create:${user.id}`, 20, 60_000);
  const input = await readJson(request, createConversationSchema);
  const conversation = await startDmConversation(db(), user.id, input.userId);
  return { conversation };
});
