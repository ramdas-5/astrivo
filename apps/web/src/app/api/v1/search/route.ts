import { searchQuerySchema, searchScopeSchema } from '@astrivo/contracts';
import { searchDirectory } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`search:${user.id}`, 60, 60_000);
  const query = searchQuerySchema.parse(readSearchParam(request, 'q', 200) ?? undefined);
  const scope = searchScopeSchema.parse(readSearchParam(request, 'scope', 20) ?? undefined);
  return searchDirectory(db(), user.id, { query, scope });
});
