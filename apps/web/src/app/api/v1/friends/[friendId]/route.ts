import { removeFriend } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ friendId: string }>(async (_request, { user, params }) => {
  return removeFriend(db(), params.friendId, user.id);
});
