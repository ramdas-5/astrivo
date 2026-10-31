import { exportAccountData } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (_request, { user }) => {
  enforceRateLimit(`export:${user.id}`, 2, 60 * 60_000);
  return exportAccountData(db(), user.id);
});
