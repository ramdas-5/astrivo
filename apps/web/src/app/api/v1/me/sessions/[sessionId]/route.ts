import { revokeSession } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ sessionId: string }>(async (_request, { user, params }) => {
  await revokeSession(db(), user.id, params.sessionId);
  return { revoked: true };
});
