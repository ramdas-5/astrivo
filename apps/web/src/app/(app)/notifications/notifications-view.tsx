'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Bell, BellRing, Check, MessageCircle, UserPlus, UsersRound } from 'lucide-react';
import type { NotificationDto, NotificationsDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { cn, formatRelative } from '@/lib/utils';
import { notifySocialChanged } from '@/lib/social-events';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState, InlineAlert } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';

function stringField(data: Record<string, unknown>, key: string): string | null {
  const value = data[key];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function describeNotification(notification: NotificationDto): {
  title: string;
  detail: string;
  icon: ReactNode;
  href: string;
  action: string;
} {
  const displayName = stringField(notification.data, 'displayName') ?? 'Someone';
  const username = stringField(notification.data, 'username');
  const conversationId = stringField(notification.data, 'conversationId');

  if (notification.type === 'friend_request') {
    return {
      title: `${displayName} sent you a friend request`,
      detail: username
        ? `@${username} wants to connect. Accept to unlock a private chat.`
        : 'Open Friends to accept or decline the request.',
      icon: <UserPlus className="size-4" aria-hidden="true" />,
      href: '/friends',
      action: 'View request',
    };
  }
  if (notification.type === 'friend_accepted') {
    return {
      title: `${displayName} accepted your friend request`,
      detail: username
        ? `You and @${username} are now friends. Your private chat is unlocked.`
        : 'Your private chat is now unlocked.',
      icon: <UsersRound className="size-4" aria-hidden="true" />,
      href: conversationId ? `/messages/${conversationId}` : '/messages',
      action: 'Open chat',
    };
  }
  return {
    title: stringField(notification.data, 'title') ?? 'Astrivo notification',
    detail: stringField(notification.data, 'body') ?? 'You have a new update on Astrivo.',
    icon: <BellRing className="size-4" aria-hidden="true" />,
    href: '/home',
    action: 'Open',
  };
}

export function NotificationsView({ initial }: { initial: NotificationsDto }) {
  const realtime = useRealtime();
  const toast = useToast();
  const [notifications, setNotifications] = useState(initial.notifications);
  const [unseenCount, setUnseenCount] = useState(initial.unseenCount);
  const [busy, setBusy] = useState<'all' | string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<NotificationsDto>('/notifications');
      setNotifications(data.notifications);
      setUnseenCount(data.unseenCount);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, []);

  useEffect(() => {
    if (realtime.status !== 'online') return;
    const off = realtime.subscribe('notification:created', (event) => {
      const notification = event.payload as NotificationDto;
      if (!notification?.id) return;
      setNotifications((current) => {
        if (current.some((item) => item.id === notification.id)) return current;
        return [notification, ...current];
      });
      if (!notification.seenAt) setUnseenCount((count) => count + 1);
    });
    return off;
  }, [realtime]);

  useEffect(() => {
    if (realtime.status !== 'online' || realtime.epoch === 0) return;
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [realtime.status, realtime.epoch, refresh]);

  async function markRead(ids?: string[]) {
    const singleId = ids && ids.length === 1 ? ids[0] : undefined;
    setBusy(singleId ?? 'all');
    try {
      const data = await apiFetch<{ unseenCount: number }>('/notifications/read', {
        method: 'POST',
        body: JSON.stringify(ids ? { ids } : {}),
      });
      const now = new Date().toISOString();
      setNotifications((current) =>
        current.map((item) =>
          item.seenAt || (ids && !ids.includes(item.id)) ? item : { ...item, seenAt: now },
        ),
      );
      setUnseenCount(data.unseenCount);
      notifySocialChanged();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-caption uppercase tracking-wide text-muted">Activity</p>
            <h1 className="mt-1 flex items-center gap-2 text-page font-semibold">
              Notifications
              {unseenCount > 0 ? <Badge tone="accent">{unseenCount} new</Badge> : null}
            </h1>
            <p className="mt-1 text-meta text-muted">
              Friend requests and updates, delivered in real time.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={unseenCount === 0 || busy !== null}
            loading={busy === 'all'}
            loadingLabel="Marking…"
            onClick={() => void markRead()}
          >
            <Check className="size-4" aria-hidden="true" /> Mark all as read
          </Button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        {error ? (
          <InlineAlert tone="danger" title="Could not refresh notifications">
            <p>{error}</p>
            <div className="mt-2">
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                Try again
              </Button>
            </div>
          </InlineAlert>
        ) : null}

        {notifications.length === 0 ? (
          <div className="rounded-md border border-line/35 bg-surface">
            <EmptyState
              icon={<Bell className="size-5" aria-hidden="true" />}
              title="You are all caught up"
              description="Friend requests and acceptances will appear here as they happen."
              action={
                <Link href="/friends" className={buttonClass('primary', 'sm')}>
                  Find friends
                </Link>
              }
            />
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {notifications.map((notification) => {
              const unread = !notification.seenAt;
              const info = describeNotification(notification);
              const isDM = notification.type === 'friend_accepted';
              return (
                <li
                  key={notification.id}
                  className={cn(
                    'rounded-md border bg-surface p-4 transition-colors',
                    unread ? 'border-accent/40 shadow-raised' : 'border-line/35',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 grid size-9 shrink-0 place-items-center rounded-sm border',
                        unread
                          ? 'border-accent/30 bg-accent/10 text-accent'
                          : 'border-line/35 bg-canvas text-muted',
                      )}
                    >
                      {info.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-meta font-semibold">
                          {info.title}
                          {unread ? (
                            <span className="ml-2 inline-block size-2 rounded-full bg-accent" aria-label="Unread" />
                          ) : null}
                        </p>
                        <time
                          dateTime={notification.createdAt}
                          className="shrink-0 text-caption text-muted"
                          suppressHydrationWarning
                        >
                          {formatRelative(notification.createdAt)}
                        </time>
                      </div>
                      <p className="mt-0.5 text-caption text-ink-secondary">{info.detail}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Link
                          href={info.href}
                          className={buttonClass(isDM ? 'primary' : 'secondary', 'sm')}
                          onClick={() => {
                            if (unread) void markRead([notification.id]);
                          }}
                        >
                          {isDM ? (
                            <MessageCircle className="size-3.5" aria-hidden="true" />
                          ) : (
                            <UserPlus className="size-3.5" aria-hidden="true" />
                          )}
                          {info.action}
                        </Link>
                        {unread ? (
                          <Button
                            variant="quiet"
                            size="sm"
                            loading={busy === notification.id}
                            loadingLabel="Marking…"
                            onClick={() => void markRead([notification.id])}
                          >
                            Mark as read
                          </Button>
                        ) : (
                          <span className="text-caption text-muted">Read</span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
