import { listNotifications } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadAppShell } from '@/lib/server-data';
import { NotificationsView } from './notifications-view';

export const metadata = { title: 'Notifications — Astrivo' };
export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const { session } = await loadAppShell('/notifications');
  const initial = await listNotifications(getDb(), session.user.id);
  return <NotificationsView initial={initial} />;
}
