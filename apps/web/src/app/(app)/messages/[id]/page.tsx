import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getConversation, getMe, listConversationMessages } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { DmChatView } from './dm-chat-view';

export const dynamic = 'force-dynamic';

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession(`/messages/${id}`);
  const db = getDb();

  let conversation;
  let history;
  let me;

  try {
    const [conv, hist, user] = await Promise.all([
      getConversation(db, id, session.user.id),
      listConversationMessages(db, id, session.user.id, { limit: 50 }),
      getMe(db, session.user.id),
    ]);
    conversation = conv;
    history = hist;
    me = user;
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
