import { z } from 'zod';
import { transferOwnership } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, z.object({ userId: z.string().uuid() }));
  await transferOwnership(db(), params.hubId, input.userId, user.id);
  return { transferred: true };
});
