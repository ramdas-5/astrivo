'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { InlineAlert } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';

type State = 'idle' | 'verifying' | 'verified' | 'failed' | 'missing';

export function VerifyEmailPanel({ token }: { token: string | null }) {
  const [state, setState] = useState<State>(token ? 'idle' : 'missing');
  const [message, setMessage] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    setState('verifying');
    apiFetch<{ verified: boolean }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then(() => setState('verified'))
      .catch((error: unknown) => {
        setMessage(
          error instanceof ApiError
            ? error.message
            : 'Verification failed. The link may have expired.',
        );
        setState('failed');
      });
  }, [token]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-page font-semibold">Verify your email</h1>
        <p className="text-meta text-muted">
          Verification unlocks Hub creation and invite management.
        </p>
      </div>

      {state === 'missing' ? (
        <InlineAlert tone="warning" title="No token in this link">
          Open the verification link from your email again, or resend it from Settings.
        </InlineAlert>
      ) : null}

      {state === 'verifying' || state === 'idle' ? (
        <div className="flex items-center gap-3 rounded-sm border border-line/40 bg-surface px-4 py-3">
          <Spinner />
          <p className="text-meta text-ink-secondary">Checking your verification token…</p>
        </div>
      ) : null}

      {state === 'verified' ? (
        <InlineAlert tone="success" title="Email verified">
          Your email address is confirmed. You can now create Hubs, invites and manage roles.
        </InlineAlert>
      ) : null}

      {state === 'failed' ? (
        <InlineAlert tone="danger" title="Verification failed">
          {message}
        </InlineAlert>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {state === 'verified' ? (
          <Link href="/home">
            <Button>Go to Astrivo</Button>
          </Link>
        ) : null}
        {state === 'failed' ? (
          <ResendVerification />
        ) : null}
        <Link href="/sign-in" className="text-link self-center text-meta">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

function ResendVerification() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        loading={loading}
        onClick={async () => {
          setLoading(true);
          setMessage(null);
          try {
            await apiFetch('/auth/resend-verification', { method: 'POST' });
            setMessage('A new verification email was queued for the signed-in account.');
          } catch (error) {
            setMessage(
              error instanceof ApiError
                ? error.message
                : 'Could not resend verification. Sign in and try again.',
            );
          } finally {
            setLoading(false);
          }
        }}
      >
        Resend verification email
      </Button>
      {message ? <p className="text-caption text-muted">{message}</p> : null}
    </div>
  );
}
