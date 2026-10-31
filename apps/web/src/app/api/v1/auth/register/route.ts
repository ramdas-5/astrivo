import { registerSchema } from '@astrivo/contracts';
import { registerUser } from '@astrivo/core';
import { db, defineRoute, enforceRateLimit, readJson } from '@/lib/http';
import { setSessionCookie } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request, { ip }) => {
  enforceRateLimit(`register:${ip}`, 5, 10 * 60_000);
  const input = await readJson(request, registerSchema);
  const result = await registerUser(db(), input, {
    userAgent: request.headers.get('user-agent'),
    ip,
  });
  await setSessionCookie(result.token, result.expiresAt);
  return {
    user: result.user,
    verificationPending: result.verificationPending,
    devVerificationUrl: result.devVerificationUrl ?? null,
  };
});
