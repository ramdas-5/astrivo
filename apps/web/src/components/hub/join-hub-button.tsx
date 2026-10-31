'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

export function JoinHubButton({ hubId, hubName }: { hubId: string; hubName: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        loading={loading}
        onClick={async () => {
          setLoading(true);
          setError(null);
          try {
            await apiFetch(`/hubs/${hubId}/join`, { method: 'POST' });
            router.push(`/h/${hubId}`);
            router.refresh();
          } catch (caught) {
            setError(errorMessage(caught));
            setLoading(false);
          }
        }}
        aria-label={`Join ${hubName}`}
      >
        Join Hub
      </Button>
      {error ? (
        <p role="alert" className="max-w-48 text-right text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
