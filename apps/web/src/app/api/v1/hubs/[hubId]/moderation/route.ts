import { listBans, listModerationHistory } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  const [history, bans] = await Promise.all([
    listModerationHistory(db(), params.hubId, user.id),
    listBans(db(), params.hubId, user.id),
  ]);
  return { history, bans };
});
