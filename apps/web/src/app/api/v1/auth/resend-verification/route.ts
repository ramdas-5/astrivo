import { resendVerificationEmail } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (_request, { user }) => {
  enforceRateLimit(`resend-verify:${user.id}`, 3, 60 * 60_000);
  return resendVerificationEmail(db(), user.id);
});
