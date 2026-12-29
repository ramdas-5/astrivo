import { createHubSchema, hubSearchQuerySchema } from '@astrivo/contracts';
import { createHub, listHubs } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson, readSearchParam } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (request, { user }) => {
  const query = hubSearchQuerySchema.parse(readSearchParam(request, 'q', 200) ?? undefined);
  return listHubs(db(), user.id, query);
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`hub-create:${user.id}`, 5, 60 * 60_000);
  const input = await readJson(request, createHubSchema);
  return createHub(db(), user.id, input);
});
