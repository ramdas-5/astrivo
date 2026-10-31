import { listReports } from '@astrivo/core';
import { db, defineProtectedRoute, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const status = readSearchParam(request, 'status', 20);
  const allowed = ['open', 'resolved', 'dismissed', 'all'] as const;
  const filter = allowed.includes((status ?? '') as (typeof allowed)[number])
    ? ((status ?? 'open') as (typeof allowed)[number])
    : 'open';
  return listReports(db(), params.hubId, user.id, filter);
});
