import { createRoleSchema } from '@astrivo/contracts';
import { createRole, listRoles } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  return listRoles(db(), params.hubId, user.id);
});

export const POST = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, createRoleSchema);
  return createRole(db(), params.hubId, user.id, input);
});
