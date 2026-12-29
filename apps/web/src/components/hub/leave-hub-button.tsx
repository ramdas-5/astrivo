'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { InlineAlert } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';

export function LeaveHubButton({
  hubId,
  hubName,
  size = 'sm',
  variant = 'destructive',
  className,
}: {
  hubId: string;
  hubName: string;
  size?: 'sm' | 'md';
  variant?: 'destructive' | 'secondary';
  className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leaveHub() {
    setLoading(true);
    setError(null);
    try {
      await apiFetch(`/hubs/${hubId}/leave`, { method: 'POST' });
      setOpen(false);
      toast.success(`You left ${hubName}.`);
      router.push('/hubs');
      router.refresh();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        leadingIcon={<LogOut className="size-4" aria-hidden="true" />}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        Leave Hub
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => {
          if (loading) return;
          setOpen(false);
          setError(null);
        }}
        onConfirm={() => void leaveHub()}
        title={`Leave ${hubName}?`}
        description="You will lose access to this Hub's rooms and messages. You can rejoin if it is public or if you receive a new invite."
        confirmLabel="Leave Hub"
        loading={loading}
      >
        {error ? (
          <InlineAlert tone="danger" title="Could not leave Hub">
            <p>{error}</p>
          </InlineAlert>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
