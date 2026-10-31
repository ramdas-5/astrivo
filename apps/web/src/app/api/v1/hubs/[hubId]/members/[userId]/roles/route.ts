import { assignRolesSchema } from '@astrivo/contracts';
import { assignMemberRoles } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute<{ hubId: string; userId: string }>(
  async (request, { user, params }) => {
    const input = await readJson(request, assignRolesSchema);
    await assignMemberRoles(db(), params.hubId, params.userId, user.id, input.roleIds);
    return { updated: true };
  },
);
