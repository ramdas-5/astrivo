'use client';

import { useState } from 'react';
import Link from 'next/link';
import { WifiOff, RefreshCw, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';

export default function OfflinePage() {
  const [checking, setChecking] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  const checkConnection = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/v1/health/live', { cache: 'no-store' });
      setIsOnline(res.ok);
    } catch {
      setIsOnline(false);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center p-6 text-center">
      <div className="w-full rounded-md border border-line/30 bg-surface p-8 shadow-raised flex flex-col items-center gap-4">
        <div className="grid size-16 place-items-center rounded-full bg-raised border border-line/40 text-accent shadow-pressed">
          <WifiOff className="size-8" aria-hidden="true" />
        </div>

        <h1 className="text-section font-bold text-ink">Connection Interrupted</h1>
        <p className="text-meta text-muted">
          Astrivo is unable to reach the realtime gateway. Unsent message drafts are preserved locally
          and will not be overwritten.
        </p>

        {isOnline !== null ? (
          <div className="w-full rounded-sm border p-3 text-meta">
            {isOnline ? (
              <div className="flex items-center justify-center gap-2 text-success">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                <span>Connection restored! You can now return to your Hubs.</span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 text-danger">
                <ShieldAlert className="size-4" aria-hidden="true" />
                <span>Still unable to connect. Check your internet connection.</span>
              </div>
            )}
          </div>
        ) : null}

        <div className="flex flex-col gap-2 w-full mt-2">
          <Button variant="primary" size="md" onClick={checkConnection} loading={checking}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Check Connection & Reconnect
          </Button>

          <Link href="/home" className={buttonClass('secondary', 'md', 'w-full')}>
            Return to Dashboard
          </Link>
        </div>

        <p className="text-caption text-muted mt-2">
          When your device reconnects, Astrivo will automatically reconcile missed message history.
        </p>
      </div>
    </div>
  );
}
