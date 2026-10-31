import { z } from 'zod';
import { timeoutMember } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  durationHours: z.number().int().min(1).max(24 * 30),
  reason: z.string().trim().max(500).optional(),
});

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, schema);
    await timeoutMember(db(), params.hubId, params.userId, user.id, input);
    return { timedOut: true };
  },
);
