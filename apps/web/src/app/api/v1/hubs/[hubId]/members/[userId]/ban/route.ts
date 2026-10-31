import { moderationActionSchema } from '@astrivo/contracts';
import { banMember } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, moderationActionSchema);
    await banMember(db(), params.hubId, params.userId, user.id, {
      reason: input.reason,
      durationHours: input.durationHours,
    });
    return { banned: true };
  },
);
