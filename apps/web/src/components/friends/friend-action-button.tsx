'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FriendshipStatus } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { notifySocialChanged } from '@/lib/social-events';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function FriendActionButton({
  user,
  initialStatus = 'none',
  initialRequestId = null,
  onChanged,
}: {
  user: { id: string; username: string; displayName: string };
  initialStatus?: FriendshipStatus;
  initialRequestId?: string | null;
  onChanged?: (status: FriendshipStatus) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [override, setOverride] = useState<{
    status: FriendshipStatus;
    requestId: string | null;
    baseStatus: FriendshipStatus;
    baseRequestId: string | null;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Ignore a local override once fresh server props arrive (for example when
  // the same person accepts our request from another tab or the Friends page).
  const overrideActive =
    override &&
    override.baseStatus === initialStatus &&
    override.baseRequestId === initialRequestId;
  const status = overrideActive ? override.status : initialStatus;
  const requestId = overrideActive ? override.requestId : initialRequestId;

  function update(next: FriendshipStatus, nextRequestId: string | null = null) {
    setOverride({
      status: next,
      requestId: nextRequestId,
      baseStatus: initialStatus,
      baseRequestId: initialRequestId,
    });
    onChanged?.(next);
    notifySocialChanged();
    router.refresh();
  }

  async function run(kind: string, action: () => Promise<void>) {
    setBusy(kind);
    try {
      await action();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  if (status === 'friends') {
    return (
      <Button
        variant="secondary"
        size="sm"
        loading={busy === 'message'}
        loadingLabel="Opening…"
        onClick={() =>
          void run('message', async () => {
            const data = await apiFetch<{ conversation: { id: string } }>('/conversations', {
              method: 'POST',
              body: JSON.stringify({ userId: user.id }),
            });
            router.push(`/messages/${data.conversation.id}`);
          })
        }
      >
        Message
      </Button>
    );
  }

  if (status === 'outgoing') {
    return (
      <span className="inline-flex items-center gap-2">
        <Badge tone="accent">Requested</Badge>
        <button
          type="button"
          disabled={busy !== null}
          className="text-caption text-muted underline-offset-2 hover:text-ink hover:underline disabled:opacity-50"
          onClick={() =>
            void run('cancel', async () => {
              if (!requestId) throw new Error('That request is no longer available.');
              await apiFetch(`/friends/requests/${requestId}`, { method: 'DELETE' });
              update('none');
            })
          }
        >
          Cancel
        </button>
      </span>
    );
  }

  if (status === 'incoming') {
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          loading={busy === 'accept'}
          loadingLabel="Accepting…"
          onClick={() =>
            void run('accept', async () => {
              if (!requestId) throw new Error('That request is no longer available.');
              await apiFetch(`/friends/requests/${requestId}/accept`, { method: 'POST' });
              update('friends');
            })
          }
        >
          Accept
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={busy === 'decline'}
          loadingLabel="Declining…"
          onClick={() =>
            void run('decline', async () => {
              if (!requestId) throw new Error('That request is no longer available.');
              await apiFetch(`/friends/requests/${requestId}/decline`, { method: 'POST' });
              update('none');
            })
          }
        >
          Decline
        </Button>
      </span>
    );
  }

  return (
    <Button
      size="sm"
      loading={busy === 'add'}
      loadingLabel="Sending…"
      onClick={() =>
        void run('add', async () => {
          const data = await apiFetch<{ request: { id: string } }>('/friends/requests', {
            method: 'POST',
            body: JSON.stringify({ username: user.username }),
          });
          update('outgoing', data.request.id);
        })
      }
    >
      Add friend
    </Button>
  );
}
