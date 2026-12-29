import { leaveHub } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  enforceRateLimit(`hub-leave:${user.id}`, 20, 60_000);
  await leaveHub(db(), params.hubId, user.id);
  return { left: true };
});
