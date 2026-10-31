import { searchAccessibleContent, searchMembers } from '@astrivo/core';
import { db, defineProtectedRoute, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (request, { user }) => {
  const query = readSearchParam(request, 'q', 100) ?? '';
  const hubId = readSearchParam(request, 'hubId', 40) ?? undefined;
  if (query.trim().length < 2) {
    return { rooms: [], messages: [], people: [], query, hubId: hubId ?? null };
  }
  const [content, people] = await Promise.all([
    searchAccessibleContent(db(), user.id, query, { hubId, limit: 20 }),
    searchMembers(db(), user.id, query),
  ]);
  return { ...content, people, hubId: hubId ?? null };
});
