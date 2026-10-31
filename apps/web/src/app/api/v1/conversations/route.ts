import { createConversationSchema } from '@astrivo/contracts';
import { createConversation, listConversations } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  return listConversations(db(), user.id);
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`conversation:${user.id}`, 20, 60 * 60_000);
  const input = await readJson(request, createConversationSchema);
  return createConversation(db(), user.id, input);
});
