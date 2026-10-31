import { z } from 'zod';
import { changePassword } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10).max(200),
});

export const POST = defineProtectedRoute(async (request, { user, auth }) => {
  enforceRateLimit(`password:${user.id}`, 5, 60 * 60_000);
  const input = await readJson(request, schema);
  await changePassword(db(), user.id, input.currentPassword, input.newPassword, auth.sessionId);
  return { changed: true };
});
