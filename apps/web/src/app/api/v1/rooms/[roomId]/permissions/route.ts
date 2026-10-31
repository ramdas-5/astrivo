import { z } from 'zod';
import { setRoomOverrides } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  overrides: z
    .array(
      z.object({
        subjectType: z.enum(['role', 'user']),
        subjectId: z.string().uuid(),
        permission: z.string().min(1).max(64),
        effect: z.enum(['allow', 'deny']),
      }),
    )
    .max(100),
});

export const PUT = defineProtectedRoute<{ roomId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, schema);
  await setRoomOverrides(db(), params.roomId, user.id, input.overrides);
  return { updated: true };
});
