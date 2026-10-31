import { unbanMember } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (_request, { user, params }) => {
    await unbanMember(db(), params.hubId, params.userId, user.id);
    return { unbanned: true };
  },
);
