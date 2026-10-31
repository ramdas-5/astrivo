import { z } from 'zod';
import { updateHubSchema } from '@astrivo/contracts';
import { AppError, deleteHub, getHubOverview, updateHub } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute<{ hubId: string }>(async (_request, { user, params }) => {
  const access = await getHubOverview(db(), params.hubId, user.id);
  return {
    id: access.hub.id,
    name: access.hub.name,
    slug: access.hub.slug,
    description: access.hub.description,
    visibility: access.hub.visibility,
    iconKey: access.hub.iconKey,
    isOwner: access.isOwner,
    roles: access.roles,
    timeoutUntil: access.timeoutUntil?.toISOString() ?? null,
  };
});

export const PATCH = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, updateHubSchema);
  await updateHub(db(), params.hubId, user.id, input);
  return { updated: true };
});

const deleteSchema = z.object({ confirmName: z.string().min(1).max(60) });

export const DELETE = defineProtectedRoute<{ hubId: string }>(async (request, { user, params }) => {
  const input = await readJson(request, deleteSchema);
  const access = await getHubOverview(db(), params.hubId, user.id);
  if (input.confirmName.trim() !== access.hub.name) {
    throw new AppError('VALIDATION_ERROR', 'Type the exact Hub name to confirm deletion.', 400, {
      confirmName: ['The name does not match this Hub.'],
    });
  }
  await deleteHub(db(), params.hubId, user.id);
  return { deleted: true };
});
