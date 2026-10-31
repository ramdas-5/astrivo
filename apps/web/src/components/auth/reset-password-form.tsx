'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FormError, FormNotice } from '@/components/ui/field';

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page font-semibold">That link is incomplete</h1>
        <p className="text-meta text-muted">
          A reset link needs its token. Request a fresh link and use it within the hour.
        </p>
        <Link href="/forgot-password" className="text-link text-meta">
          Request a new reset link
        </Link>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    const confirmation = String(data.get('confirmation') ?? '');

    if (password !== confirmation) {
      setFieldErrors({ confirmation: 'The passwords do not match.' });
      setLoading(false);
      return;
    }

    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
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
        setError('Could not reset your password. Check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-page font-semibold">Password reset</h1>
        <FormNotice>
          Your password was changed and existing sessions were revoked. Sign in with your new
          password.
        </FormNotice>
        <Link href="/sign-in" className="text-link text-meta">
          Continue to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page font-semibold">Choose a new password</h1>
        <p className="text-meta text-muted">
          This link works once. Resetting revokes your other active sessions.
        </p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field
          id="password"
          name="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          hint="At least 10 characters"
          error={fieldErrors.password}
        />
        <Field
          id="confirmation"
          name="confirmation"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          error={fieldErrors.confirmation}
        />
        <Button type="submit" size="lg" loading={loading} loadingLabel="Resetting…">
          Reset password
        </Button>
      </form>
    </div>
  );
}
