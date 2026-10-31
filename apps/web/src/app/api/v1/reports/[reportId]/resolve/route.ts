import { z } from 'zod';
import { resolveReport } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  hubId: z.string().uuid(),
  resolution: z.enum(['resolved', 'dismissed']),
});

export const POST = defineProtectedRoute<{ reportId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, schema);
    await resolveReport(db(), input.hubId, params.reportId, user.id, input.resolution);
    return { resolved: true };
  },
);
