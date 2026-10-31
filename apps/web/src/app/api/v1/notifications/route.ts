import { z } from 'zod';
import { countUnseenNotifications, listNotifications, markNotificationsSeen } from '@astrivo/core';
import { db, defineProtectedRoute, readJson } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  const [notifications, unseen] = await Promise.all([
    listNotifications(db(), user.id, 60),
    countUnseenNotifications(db(), user.id),
  ]);
  return { notifications, unseen };
});

export const POST = defineProtectedRoute(async (request, { user }) => {
  const input = await readJson(
    request,
    z.object({ ids: z.array(z.string().uuid()).max(100).optional() }),
  );
  await markNotificationsSeen(db(), user.id, input.ids);
  return { read: true };
});
