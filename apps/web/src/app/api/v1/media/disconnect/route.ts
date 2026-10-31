import { z } from 'zod';
import { endMediaParticipation } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ roomId: z.string().uuid() });

export const POST = defineProtectedRoute(async (request, { user }) => {
  const input = await readJson(request, schema);
  await endMediaParticipation(db(), user.id, input.roomId);
  return { disconnected: true };
});
