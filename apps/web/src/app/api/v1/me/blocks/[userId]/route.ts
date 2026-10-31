import { unblockUser } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ userId: string }>(async (_request, { user, params }) => {
  await unblockUser(db(), user.id, params.userId);
  return { unblocked: true };
});
