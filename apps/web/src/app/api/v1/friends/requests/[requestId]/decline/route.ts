import { declineFriendRequest } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ requestId: string }>(async (_request, { user, params }) => {
  return declineFriendRequest(db(), params.requestId, user.id);
});
