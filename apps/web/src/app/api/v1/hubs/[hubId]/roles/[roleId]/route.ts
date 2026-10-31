import { updateRoleSchema } from '@astrivo/contracts';
import { deleteRole, updateRole } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = defineProtectedRoute<{ hubId: string; roleId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, updateRoleSchema);
    await updateRole(db(), params.hubId, params.roleId, user.id, input);
    return { updated: true };
  },
);

export const DELETE = defineProtectedRoute<{ hubId: string; roleId: string }>(
  async (_request, { user, params }) => {
    await deleteRole(db(), params.hubId, params.roleId, user.id);
    return { deleted: true };
  },
);
