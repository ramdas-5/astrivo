import { getPublicProfile } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ username: string }>(async (_request, { user, params }) => {
  return getPublicProfile(db(), params.username, user.id);
});
