import { verifyEmailSchema } from '@astrivo/contracts';
import { verifyEmailToken } from '@astrivo/core';
import { db, defineRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request, { ip }) => {
  enforceRateLimit(`verify:${ip}`, 20, 60 * 60_000);
  const input = await readJson(request, verifyEmailSchema);
  const verified = await verifyEmailToken(db(), input.token);
  return { verified };
});
