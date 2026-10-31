'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserX, Shield } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/toast';
import { EmptyState } from '@/components/ui/empty-state';

interface BlockedItem {
  id: string;
  username: string;
  displayName: string;
  color: string;
}

export function BlockedUsersList({ initialBlocked }: { initialBlocked: BlockedItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [list, setList] = useState(initialBlocked);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const handleUnblock = async (userId: string, username: string) => {
    setUnblockingId(userId);
    try {
      await apiFetch(`/api/v1/me/blocks/${userId}`, { method: 'DELETE' });
      setList((current) => current.filter((u) => u.id !== userId));
      toast.success(`Unblocked @${username}`);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUnblockingId(null);
    }
  };

  if (list.length === 0) {
    return (
      <EmptyState
        title="No blocked users"
        description="You have not blocked any users. Your direct conversations and interactions remain open per your privacy preferences."
        icon={<Shield className="size-6 text-accent" aria-hidden="true" />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {list.map((user) => (
        <div
          key={user.id}
          className="flex items-center justify-between gap-4 rounded-sm border border-line/30 bg-canvas/60 p-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={user.displayName} color={user.color} size="md" />
            <div className="min-w-0">
              <p className="truncate text-meta font-medium text-ink">{user.displayName}</p>
              <p className="truncate text-caption text-muted">@{user.username}</p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={unblockingId === user.id}
            onClick={() => handleUnblock(user.id, user.username)}
          >
            Unblock
          </Button>
        </div>
      ))}
    </div>
  );
}
