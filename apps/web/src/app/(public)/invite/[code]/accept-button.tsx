'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { useToast } from '@/components/ui/toast';

export function AcceptInviteButton({ code, hubId }: { code: string; hubId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const handleAccept = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ hubId: string; alreadyMember: boolean }>(
        `/api/v1/invites/${code}/accept`,
        { method: 'POST' },
      );
      if (res.alreadyMember) {
        toast.show('You are already a member of this Hub.', 'info');
      } else {
        toast.success('Successfully joined the Hub!');
      }
      router.push(`/h/${res.hubId}`);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <Button
      variant="primary"
      size="lg"
      className="w-full"
      loading={loading}
      onClick={handleAccept}
    >
      Accept Invite & Enter Hub
    </Button>
  );
}
