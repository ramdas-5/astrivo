import { loginSchema } from '@astrivo/contracts';
import { loginUser } from '@astrivo/core';
import { db, defineRoute, enforceRateLimit, readJson } from '@/lib/http';
import { setSessionCookie } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request, { ip }) => {
  enforceRateLimit(`login:${ip}`, 10, 5 * 60_000);
  const input = await readJson(request, loginSchema);
  enforceRateLimit(`login:account:${input.email.toLowerCase()}`, 8, 15 * 60_000);

  const result = await loginUser(db(), input.email, input.password, {
    userAgent: request.headers.get('user-agent'),
    ip,
  });
  await setSessionCookie(result.token, result.expiresAt);
  return {
    user: result.user,
    verificationPending: result.verificationPending,
  };
});
