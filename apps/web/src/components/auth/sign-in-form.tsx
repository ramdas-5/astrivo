'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { apiFetch, ApiError, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';

interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  emailVerified: boolean;
}

export function SignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [verificationPending, setVerificationPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});
    setVerificationPending(false);

    const data = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ user: AuthUser; verificationPending: boolean }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email: String(data.get('email') ?? ''),
            password: String(data.get('password') ?? ''),
          }),
        },
      );
      setVerificationPending(result.verificationPending);
      router.push(next && next.startsWith('/') ? next : '/home');
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        if (caught.details) {
          setFieldErrors(
            Object.fromEntries(
              Object.entries(caught.details).map(([key, messages]) => [key, messages[0] ?? '']),
            ),
          );
        }
      } else {
        setError(errorMessage(caught));
      }
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page font-semibold">Welcome back</h1>
        <p className="text-meta text-muted">
          Sign in to rejoin your Hubs and pick up the conversation.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field
          id="email"
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          error={fieldErrors.email}
          placeholder="you@example.com"
        />
        <Field
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          error={fieldErrors.password}
        />
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-meta text-ink-secondary hover:text-ink hover:underline">
            Forgot your password?
          </Link>
        </div>
        <Button type="submit" size="lg" loading={loading} loadingLabel="Signing in…">
          Sign in
        </Button>
      </form>

      {verificationPending ? (
        <p className="rounded-sm border border-warning/50 bg-warning/10 px-3 py-2 text-meta text-warning">
          Your email is not verified yet. You can explore Astrivo now, but creating Hubs and invites
          requires verification.
        </p>
      ) : null}

      <p className="text-meta text-muted">
        New to Astrivo?{' '}
        <Link href="/sign-up" className="text-link">
          Create an account
        </Link>
      </p>
    </div>
  );
}
