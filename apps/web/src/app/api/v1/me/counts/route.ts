import {
  countIncomingFriendRequests,
  countUnseenNotifications,
  unreadConversationCount,
} from '@astrivo/core';
import { db, defineProtectedRoute } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = defineProtectedRoute(async (_request, { user }) => {
  const database = db();
  const [unseenNotifications, incomingFriendRequests, unreadConversations] = await Promise.all([
    countUnseenNotifications(database, user.id),
    countIncomingFriendRequests(database, user.id),
    unreadConversationCount(database, user.id),
  ]);
  return { unseenNotifications, incomingFriendRequests, unreadConversations };
});
