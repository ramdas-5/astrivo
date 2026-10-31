import { joinPublicHub } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  enforceRateLimit(`hub-join:${user.id}`, 20, 60 * 60_000);
  return joinPublicHub(db(), params.hubId, user.id);
});
