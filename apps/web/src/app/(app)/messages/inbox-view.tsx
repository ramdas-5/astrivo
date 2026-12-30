'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, UsersRound } from 'lucide-react';
import type { ConversationSummaryDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { cn, formatRelative } from '@/lib/utils';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { Avatar } from '@/components/ui/avatar';
import { CountBadge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState, InlineAlert } from '@/components/ui/empty-state';

export function InboxView({
  initialConversations,
}: {
  initialConversations: ConversationSummaryDto[];
}) {
  const realtime = useRealtime();
  const [conversations, setConversations] = useState(initialConversations);
  const [error, setError] = useState<string | null>(null);
  const ticketRef = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++ticketRef.current;
    try {
      const data = await apiFetch<{ conversations: ConversationSummaryDto[] }>('/conversations');
      if (ticket !== ticketRef.current) return;
      setConversations(data.conversations);
      setError(null);
    } catch (caught) {
      if (ticket !== ticketRef.current) return;
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    if (realtime.status !== 'online') return;
    const offMessage = realtime.subscribe('conversation:message:created', () => {
      void refresh();
    });
    const offFriends = realtime.subscribe('friends:updated', () => {
      void refresh();
    });
    const offPresence = realtime.subscribe('presence:changed', (event) => {
      const payload = event.payload as {
        userId?: string;
        online?: boolean;
        lastSeenAt?: string | null;
      };
      if (!payload?.userId) return;
      setConversations((current) =>
        current.map((conversation) => {
          const other = conversation.otherUser;
          return {
            ...conversation,
            members: conversation.members.map((member) =>
              member.id === payload.userId
                ? {
                    ...member,
                    online: Boolean(payload.online),
                    lastSeenAt: payload.lastSeenAt ?? member.lastSeenAt,
                  }
                : member,
            ),
            otherUser:
              other && other.id === payload.userId
                ? {
                    ...other,
                    online: Boolean(payload.online),
                    lastSeenAt: payload.lastSeenAt ?? other.lastSeenAt,
                  }
                : other,
          };
        }),
      );
    });
    return () => {
      offMessage();
      offFriends();
      offPresence();
    };
  }, [realtime, refresh]);

  useEffect(() => {
    if (realtime.status !== 'online' || realtime.epoch === 0) return;
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [realtime.status, realtime.epoch, refresh]);

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-caption uppercase tracking-wide text-muted">Private chats</p>
            <h1 className="mt-1 text-page font-semibold">Messages</h1>
            <p className="mt-1 text-meta text-muted">
              Direct conversations with your accepted friends.
            </p>
          </div>
          <Link href="/friends" className={buttonClass('secondary', 'sm')}>
            <UsersRound className="size-4" aria-hidden="true" /> Friends
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 sm:px-6">
        {error ? (
          <InlineAlert tone="danger" title="Could not refresh messages">
            <p>{error}</p>
            <div className="mt-2">
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                Try again
              </Button>
            </div>
          </InlineAlert>
        ) : null}

        {conversations.length === 0 ? (
          <div className="rounded-md border border-line/35 bg-surface">
            <EmptyState
              icon={<MessageCircle className="size-5" aria-hidden="true" />}
              title="No private chats yet"
              description="Become friends with someone first. Once they accept your friend request, a private conversation unlocks here."
              action={
                <Link href="/friends" className={buttonClass('primary', 'sm')}>
                  Find friends
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {conversations.map((conversation) => {
              const other = conversation.otherUser;
              return (
                <li key={conversation.id}>
                  <Link
                    href={`/messages/${conversation.id}`}
                    className={cn(
                      'flex items-center gap-3 rounded-md border border-line/35 bg-surface p-3.5 transition-colors hover:bg-hover',
                      conversation.unreadCount > 0 && 'border-accent/35',
                    )}
                  >
                    <div className="relative shrink-0">
                      <Avatar
                        name={other?.displayName ?? conversation.title}
                        color={other?.color ?? 'accent'}
                        size="md"
                      />
                      <span
                        className={cn(
                          'absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface',
                          other?.online ? 'bg-success' : 'bg-muted',
                        )}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="truncate text-meta font-semibold">
                          {other?.displayName ?? conversation.title}
                        </p>
                        <span
                          className="shrink-0 text-caption text-muted"
                          suppressHydrationWarning
                        >
                          {conversation.lastMessageAt
                            ? formatRelative(conversation.lastMessageAt)
                            : 'New conversation'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            'truncate text-caption',
                            conversation.unreadCount > 0
                              ? 'font-medium text-ink'
                              : 'text-muted',
                          )}
                        >
                          {conversation.lastMessagePreview ||
                            (other?.online ? 'Online now' : 'No messages yet')}
                        </p>
                        <CountBadge
                          count={conversation.unreadCount}
                          label={`unread ${conversation.unreadCount === 1 ? 'message' : 'messages'}`}
                        />
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
