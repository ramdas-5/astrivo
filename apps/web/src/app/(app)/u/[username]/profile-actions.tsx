'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageSquare, Settings, Ban, ShieldAlert } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';

export function ProfileActions({
  targetUserId,
  targetUsername,
  isSelf,
  isBlocked,
}: {
  targetUserId: string;
  targetUsername: string;
  isSelf: boolean;
  isBlocked: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [blocked, setBlocked] = useState(isBlocked);
  const [loading, setLoading] = useState(false);

  const toggleBlock = async () => {
    setLoading(true);
    try {
      if (blocked) {
        await apiFetch(`/api/v1/me/blocks/${targetUserId}`, { method: 'DELETE' });
        setBlocked(false);
        toast.success(`Unblocked @${targetUsername}`);
      } else {
        await apiFetch(`/api/v1/me/blocks`, {
          method: 'POST',
          body: JSON.stringify({ userId: targetUserId }),
        });
        setBlocked(true);
        toast.show(`Blocked @${targetUsername}`, 'warning');
      }
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const startDm = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ id: string }>(`/api/v1/conversations`, {
        method: 'POST',
        body: JSON.stringify({ recipientId: targetUserId }),
      });
      router.push(`/messages/${res.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setLoading(false);
    }
  };

  if (isSelf) {
    return (
      <Link href="/settings/profile" className={buttonClass('secondary', 'md')}>
        <Settings className="size-4" aria-hidden="true" />
        Edit profile
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="primary" size="md" onClick={startDm} loading={loading}>
        <MessageSquare className="size-4" aria-hidden="true" />
        Message
      </Button>

      <Button
        variant={blocked ? 'destructive' : 'quiet'}
        size="md"
        onClick={toggleBlock}
        disabled={loading}
      >
        <Ban className="size-4" aria-hidden="true" />
        {blocked ? 'Blocked' : 'Block'}
      </Button>
    </div>
  );
}
