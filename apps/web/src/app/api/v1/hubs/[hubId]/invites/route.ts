import { createInviteSchema } from '@astrivo/contracts';
import { createInvite, ensureEmailVerified, listInvites } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  return listInvites(db(), params.hubId, user.id);
});

export const POST = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  enforceRateLimit(`invite-create:${user.id}`, 20, 60 * 60_000);
  await ensureEmailVerified(db(), user.id);
  const input = await readJson(request, createInviteSchema);
  return createInvite(db(), params.hubId, user.id, input);
});
