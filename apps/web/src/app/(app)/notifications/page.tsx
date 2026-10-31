import { getDb } from '@astrivo/database';
import { countUnseenNotifications, listNotifications } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { NotificationsList } from './notifications-list';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const session = await requireSession('/notifications');
  const db = getDb();
  const [notifications, unseen] = await Promise.all([
    listNotifications(db, session.user.id, 60),
    countUnseenNotifications(db, session.user.id),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Notifications</h1>
        <p className="text-meta text-muted">
          Mentions, invitations, system notices, and moderation alerts.
        </p>
      </div>

      <NotificationsList initialNotifications={notifications} initialUnseen={unseen} />
    </div>
  );
}
