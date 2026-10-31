import { revokeInvite } from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const DELETE = defineProtectedRoute<{ hubId: string; inviteId: string }>(
  async (_request, { user, params }) => {
    await revokeInvite(db(), params.hubId, params.inviteId, user.id);
    return { revoked: true };
  },
);
