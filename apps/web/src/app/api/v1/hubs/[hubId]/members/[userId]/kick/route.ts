import { z } from 'zod';
import { kickMember } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(
      request,
      z.object({ reason: z.string().trim().max(500).optional() }),
    );
    await kickMember(db(), params.hubId, params.userId, user.id, input.reason);
    return { kicked: true };
  },
);
