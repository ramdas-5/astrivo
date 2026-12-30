import { cancelFriendRequest } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ requestId: string }>(async (_request, { user, params }) => {
  return cancelFriendRequest(db(), params.requestId, user.id);
});
