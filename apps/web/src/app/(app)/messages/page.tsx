import { listConversations } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadAppShell } from '@/lib/server-data';
import { InboxView } from './inbox-view';

export const metadata = { title: 'Messages — Astrivo' };
export const dynamic = 'force-dynamic';

export default async function MessagesPage() {
  const { session } = await loadAppShell('/messages');
  const conversations = await listConversations(getDb(), session.user.id);
  return <InboxView initialConversations={conversations} />;
}
