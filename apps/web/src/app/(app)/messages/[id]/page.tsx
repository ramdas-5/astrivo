import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getConversation, listConversationMessages } from '@astrivo/core';
import { loadAppShell } from '@/lib/server-data';
import { DmChatView } from './dm-chat-view';

export const dynamic = 'force-dynamic';

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // The (app) layout already loaded this viewer for the request.
  const { me, session } = await loadAppShell();
  const db = getDb();

  let conversation;
  let history;

  try {
    [conversation, history] = await Promise.all([
      getConversation(db, id, session.user.id),
      listConversationMessages(db, id, session.user.id, { limit: 50 }),
    ]);
  } catch {
    notFound();
  }

  const otherMembers = conversation.members.filter((m) => m.id !== me.id);
  const title =
    conversation.title ||
    (conversation.kind === 'group'
      ? otherMembers.map((m) => m.displayName).join(', ') || 'Group Chat'
      : otherMembers[0]?.displayName ?? 'Direct Message');

  return (
    <DmChatView
      conversation={{
        id: conversation.id,
        kind: conversation.kind,
        title,
        members: conversation.members,
      }}
      initialMessages={history.messages}
      initialCursor={history.nextCursor}
      initialHasMore={history.hasMore}
      me={{
        id: me.id,
        displayName: me.displayName,
        username: me.username,
        color: me.color,
      }}
    />
  );
}
