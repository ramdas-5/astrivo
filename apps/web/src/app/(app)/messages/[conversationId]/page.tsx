import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppError, getConversation, listConversationMessages } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadAppShell } from '@/lib/server-data';
import { ConversationView } from '@/components/chat/conversation-view';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const metadata = { title: 'Direct message — Astrivo' };
export const dynamic = 'force-dynamic';

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const { session, me } = await loadAppShell(`/messages/${conversationId}`);
  const db = getDb();

  let conversation;
  let history;
  try {
    [conversation, history] = await Promise.all([
      getConversation(db, conversationId, session.user.id),
      listConversationMessages(db, conversationId, session.user.id, { limit: 50 }),
    ]);
  } catch (error) {
    if (error instanceof AppError && error.code === 'FORBIDDEN') {
      return (
        <div className="scroll-contained min-h-0 flex-1">
          <div className="mx-auto w-full max-w-xl px-4 py-12">
            <div className="rounded-md border border-line/35 bg-surface">
              <EmptyState
                title="This conversation is unavailable"
                description="Only accepted friends can exchange direct messages. Send a friend request, or wait for them to accept yours."
                action={
                  <Link href="/friends" className={buttonClass('primary', 'sm')}>
                    Go to Friends
                  </Link>
                }
              />
            </div>
          </div>
        </div>
      );
    }
    if (error instanceof AppError) notFound();
    throw error;
  }

  return (
    <ConversationView
      conversation={conversation}
      me={{
        id: me.id,
        displayName: me.displayName,
        username: me.username,
        color: me.color,
      }}
      initialMessages={history.messages}
      initialCursor={history.nextCursor}
      initialHasMore={history.hasMore}
    />
  );
}
