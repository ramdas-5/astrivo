import { searchMembers } from '@astrivo/core';
import { db, defineProtectedRoute, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (request, { user }) => {
  const query = readSearchParam(request, 'q', 100);
  if (query) return searchMembers(db(), user.id, query);
  return [];
});
