import { markNotificationsReadSchema } from '@astrivo/contracts';
import { markNotificationsSeen } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = defineProtectedRoute(async (request, { user }) => {
  const input = await readJson(request, markNotificationsReadSchema);
  const unseenCount = await markNotificationsSeen(db(), user.id, input.ids);
  return { unseenCount };
});
