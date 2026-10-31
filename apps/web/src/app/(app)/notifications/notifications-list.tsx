'use client';

import { useState } from 'react';
import { Bell, CheckCheck, MessageCircle, Shield, UserPlus, Info } from 'lucide-react';
import type { NotificationDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

export function NotificationsList({
  initialNotifications,
  initialUnseen,
}: {
  initialNotifications: NotificationDto[];
  initialUnseen: number;
}) {
  const toast = useToast();
  const [items, setItems] = useState(initialNotifications);
  const [unseen, setUnseen] = useState(initialUnseen);
  const [marking, setMarking] = useState(false);

  const markAllRead = async () => {
    setMarking(true);
    try {
      await apiFetch('/api/v1/notifications', { method: 'POST', body: JSON.stringify({}) });
      setItems((prev) => prev.map((item) => ({ ...item, seenAt: new Date().toISOString() })));
      setUnseen(0);
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setMarking(false);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'mention':
        return <MessageCircle className="size-5 text-accent" aria-hidden="true" />;
      case 'dm':
        return <MessageCircle className="size-5 text-success" aria-hidden="true" />;
      case 'invite':
        return <UserPlus className="size-5 text-accent" aria-hidden="true" />;
      case 'moderation':
        return <Shield className="size-5 text-danger" aria-hidden="true" />;
      default:
        return <Info className="size-5 text-muted" aria-hidden="true" />;
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="All caught up"
        description="You have no notifications right now. Activity and mentions from your Hubs will appear here."
        icon={<Bell className="size-6 text-accent" aria-hidden="true" />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {unseen > 0 ? (
        <div className="flex items-center justify-between gap-4 rounded-sm border border-line/30 bg-surface/70 px-4 py-2.5">
          <span className="text-meta text-ink">
            You have <strong className="text-accent">{unseen}</strong> unread notification{unseen === 1 ? '' : 's'}.
          </span>
          <Button variant="secondary" size="sm" onClick={markAllRead} loading={marking}>
            <CheckCheck className="size-4" aria-hidden="true" />
            Mark all read
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        {items.map((n) => {
          const isUnread = !n.seenAt;
          const text = (n.data as { text?: string })?.text ?? 'Activity on your account';
          const hubName = (n.data as { hubName?: string })?.hubName;

          return (
            <div
              key={n.id}
              className={cn(
                'flex items-start gap-4 rounded-md border p-4 transition-colors shadow-raised',
                isUnread
                  ? 'border-focus/60 bg-surface text-ink'
                  : 'border-line/25 bg-canvas/40 text-ink-secondary',
              )}
            >
              <div className="grid size-10 shrink-0 place-items-center rounded-xs bg-raised">
                {getIcon(n.type)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge tone={isUnread ? 'accent' : 'neutral'}>{n.type}</Badge>
                  {hubName ? <span className="text-caption font-medium text-muted">{hubName}</span> : null}
                  <span className="ml-auto text-caption text-muted">
                    {new Date(n.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="mt-1 text-meta text-ink">{text}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
