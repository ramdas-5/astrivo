import { createReportSchema } from '@astrivo/contracts';
import { createReport } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`report:${user.id}`, 5, 60 * 60_000);
  const input = await readJson(request, createReportSchema);
  return createReport(db(), user.id, input);
});
