import { mediaTokenSchema } from '@astrivo/contracts';
import { issueMediaToken, mediaConfigured } from '@astrivo/core';
import { db, defineProtectedRoute, enforceRateLimit, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async () => {
  return { configured: mediaConfigured() };
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  enforceRateLimit(`media-token:${user.id}`, 20, 60_000);
  const input = await readJson(request, mediaTokenSchema);
  return issueMediaToken(db(), user.id, input);
});
