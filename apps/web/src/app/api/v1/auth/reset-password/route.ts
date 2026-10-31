import { resetPasswordSchema } from '@astrivo/contracts';
import { resetPasswordWithToken } from '@astrivo/core';
import { db, defineRoute, enforceRateLimit, readJson } from '@/lib/http';
import { clearSessionCookie } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request, { ip }) => {
  enforceRateLimit(`reset:${ip}`, 10, 60 * 60_000);
  const input = await readJson(request, resetPasswordSchema);
  await resetPasswordWithToken(db(), input.token, input.password);
  await clearSessionCookie();
  return { reset: true };
});
