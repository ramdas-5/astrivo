import { listFriendsOverview } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadAppShell } from '@/lib/server-data';
import { FriendsView } from './friends-view';

export const metadata = { title: 'Friends — Astrivo' };
export const dynamic = 'force-dynamic';

export default async function FriendsPage() {
  const { session } = await loadAppShell('/friends');
  const overview = await listFriendsOverview(getDb(), session.user.id);
  return <FriendsView initialOverview={overview} />;
}
