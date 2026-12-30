import { sendFriendRequestSchema } from '@astrivo/contracts';
import { sendFriendRequest } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`friend-request:${user.id}`, 20, 60_000);
  const input = await readJson(request, sendFriendRequestSchema);
  const requestDto = await sendFriendRequest(db(), user.id, input.username);
  return { request: requestDto };
});
