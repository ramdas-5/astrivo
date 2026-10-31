import { acceptInvite, ensureEmailVerified } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ code: string }>(async (_request, { user, params }) => {
  enforceRateLimit(`invite-accept:${user.id}`, 20, 60 * 60_000);
  await ensureEmailVerified(db(), user.id);
  return acceptInvite(db(), params.code, user.id);
});
