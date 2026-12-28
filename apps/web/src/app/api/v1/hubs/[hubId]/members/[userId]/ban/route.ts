import { z } from 'zod';
import { banMember } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const banSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, banSchema);
    await banMember(db(), params.hubId, params.userId, user.id, {
      reason: input.reason,
    });
    return { banned: true };
  },
);
