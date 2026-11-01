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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setFieldErrors({});

    const data = new FormData(event.currentTarget);
    try {
      await apiFetch<{ user: AuthUser }>(
        '/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email: String(data.get('email') ?? ''),
            password: String(data.get('password') ?? ''),
          }),
        },
      );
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
          Sign in with your email or username to rejoin your Hubs and pick up the conversation.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field
          id="email"
          name="email"
          label="Email or username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          error={fieldErrors.email}
          placeholder="you@example.com or alex-demo"
          hint="Use either the email address or the username on your account."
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

      <p className="text-meta text-muted">
        New to Astrivo?{' '}
        <Link href="/sign-up" className="text-link">
          Create an account
        </Link>
      </p>
    </div>
  );
}
