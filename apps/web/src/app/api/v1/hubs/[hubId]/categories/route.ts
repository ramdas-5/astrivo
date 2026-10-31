import { createCategorySchema } from '@astrivo/contracts';
import { createCategory } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, createCategorySchema);
  return createCategory(db(), params.hubId, user.id, input.name);
});
