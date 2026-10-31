import { revokeSessionByToken } from '@astrivo/core';
import { db, defineRoute } from '@/lib/http';
import { clearSessionCookie, sessionTokenFromRequest } from '@/lib/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineRoute(async (request) => {
  const token = sessionTokenFromRequest(request);
  if (token) {
    await revokeSessionByToken(db(), token);
  }
  await clearSessionCookie();
  return { signedOut: true };
});
