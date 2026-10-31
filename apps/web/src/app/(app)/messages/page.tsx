import Link from 'next/link';
import { MessageSquare, Plus, Clock } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { listConversations } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { Avatar } from '@/components/ui/avatar';
import { CountBadge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export default async function MessagesInboxPage() {
  const session = await requireSession('/messages');
  const conversations = await listConversations(getDb(), session.user.id);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-line/30 pb-4">
        <div>
          <h1 className="text-page font-bold tracking-tight text-ink">Direct Messages</h1>
          <p className="text-meta text-muted">
            Private 1-on-1 conversations and group discussions across your communities.
          </p>
        </div>
        <Link href="/messages/new" className={buttonClass('primary', 'md')}>
          <Plus className="size-4" aria-hidden="true" />
          New conversation
        </Link>
      </div>

      {conversations.length === 0 ? (
        <EmptyState
          title="No conversations yet"
          description="You don't have any open direct messages. Start a conversation with someone you know or a fellow Hub member."
          action={
            <Link href="/messages/new" className={buttonClass('primary', 'md')}>
              Start a Conversation
            </Link>
          }
          icon={<MessageSquare className="size-6 text-accent" aria-hidden="true" />}
        />
      ) : (
        <div className="flex flex-col gap-2">
          {conversations.map((conv) => {
            const isGroup = conv.kind === 'group';
            const displayTitle = conv.title || (isGroup ? 'Group Conversation' : 'Direct Message');
            return (
              <Link
                key={conv.id}
                href={`/messages/${conv.id}`}
                className="flex items-center justify-between gap-4 rounded-md border border-line/30 bg-surface p-4 transition-colors hover:bg-hover shadow-raised"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={displayTitle} color="#D4B08F" size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-meta font-semibold text-ink">{displayTitle}</p>
                      {conv.unreadCount > 0 ? (
                        <CountBadge count={conv.unreadCount} label="unread messages" />
                      ) : null}
                    </div>
                    {conv.lastMessagePreview ? (
                      <p className="truncate text-caption text-muted">
                        {conv.lastMessagePreview}
                      </p>
                    ) : (
                      <p className="italic text-caption text-muted">No messages yet</p>
                    )}
                  </div>
                </div>

                {conv.lastMessageAt ? (
                  <span className="shrink-0 text-caption text-muted">
                    {new Date(conv.lastMessageAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
