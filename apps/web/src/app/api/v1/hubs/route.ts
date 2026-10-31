import { createHubSchema } from '@astrivo/contracts';
import { createHub, ensureEmailVerified, listHubs } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  return listHubs(db(), user.id);
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`hub-create:${user.id}`, 5, 60 * 60_000);
  const input = await readJson(request, createHubSchema);
  await ensureEmailVerified(db(), user.id);
  return createHub(db(), user.id, input);
});
