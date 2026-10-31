import { featureFlags, listPublicHubs } from '@astrivo/core';
import { db, defineRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineRoute(async () => {
  if (!featureFlags().discovery) return { enabled: false, hubs: [] };
  return { enabled: true, hubs: await listPublicHubs(db(), 32) };
});
