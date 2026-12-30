import { listNotifications } from '@astrivo/core';
import { db, defineProtectedRoute, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (request, { user }) => {
  const limitParam = readSearchParam(request, 'limit', 10);
  const limit = limitParam ? Number(limitParam) : 50;
  return listNotifications(db(), user.id, Number.isFinite(limit) ? limit : 50);
});
