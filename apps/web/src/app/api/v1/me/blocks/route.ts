import { z } from 'zod';
import { blockUser, listBlockedUsers } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  return listBlockedUsers(db(), user.id);
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  const input = await readJson(request, z.object({ userId: z.string().uuid() }));
  await blockUser(db(), user.id, input.userId);
  return { blocked: true };
});
