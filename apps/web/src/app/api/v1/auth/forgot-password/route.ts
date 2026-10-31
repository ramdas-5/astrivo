import { forgotPasswordSchema } from '@astrivo/contracts';
import { requestPasswordReset } from '@astrivo/core';
import { db, defineRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request, { ip }) => {
  enforceRateLimit(`forgot:${ip}`, 5, 60 * 60_000);
  const input = await readJson(request, forgotPasswordSchema);
  const result = await requestPasswordReset(db(), input.email);

  // Always generic: never disclose whether an account exists.
  return {
    message: 'If that email belongs to an Astrivo account, a reset link is on its way.',
    devResetUrl: result.devResetUrl ?? null,
  };
});
