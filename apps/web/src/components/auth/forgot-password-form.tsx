'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FormError, FormNotice } from '@/components/ui/field';

export function ForgotPasswordForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; devResetUrl: string | null } | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      const outcome = await apiFetch<{ message: string; devResetUrl: string | null }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: String(data.get('email') ?? '') }),
        },
      );
      setResult(outcome);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Could not request a reset link. Check your connection and try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page font-semibold">Reset your password</h1>
        <p className="text-meta text-muted">
          Enter the email on your account. If it exists, a single-use link is created.
        </p>
      </div>

      {result ? (
        <div className="flex flex-col gap-4">
          <FormNotice>{result.message}</FormNotice>
          {result.devResetUrl ? (
            <FormNotice>
              <p className="font-medium text-ink">Development mode</p>
              <a href={result.devResetUrl} className="text-link mt-1 block break-all">
                {result.devResetUrl}
              </a>
            </FormNotice>
          ) : null}
          <Link href="/sign-in" className="text-link text-meta">
            Back to sign in
          </Link>
        </div>
      ) : (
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
            placeholder="you@example.com"
          />
          <Button type="submit" size="lg" loading={loading} loadingLabel="Requesting…">
            Send reset link
          </Button>
          <Link href="/sign-in" className="text-meta text-ink-secondary hover:text-ink hover:underline">
            Back to sign in
          </Link>
        </form>
      )}
    </div>
  );
}
