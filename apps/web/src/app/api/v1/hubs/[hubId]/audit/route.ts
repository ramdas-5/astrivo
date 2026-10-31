import { listAuditLogs } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  return listAuditLogs(db(), params.hubId, user.id, 150);
});
