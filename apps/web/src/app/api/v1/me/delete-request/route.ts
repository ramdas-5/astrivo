import { z } from 'zod';
import { deleteAccount } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';
import { clearSessionCookie } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ password: z.string().min(1).max(200) });

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`delete-account:${user.id}`, 3, 60 * 60_000);
  const input = await readJson(request, schema);
  await deleteAccount(db(), user.id, input.password);
  await clearSessionCookie();
  return { deleted: true };
});
