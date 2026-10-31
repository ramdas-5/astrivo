import { leaveHub } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  await leaveHub(db(), params.hubId, user.id);
  return { left: true };
});
