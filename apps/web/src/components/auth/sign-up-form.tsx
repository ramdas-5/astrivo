'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';

export function SignUpForm({ next }: { next?: string }) {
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
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: String(data.get('email') ?? ''),
          username: String(data.get('username') ?? ''),
          displayName: String(data.get('displayName') ?? ''),
          password: String(data.get('password') ?? ''),
        }),
      });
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
        setError('Could not create your account. Check your connection and try again.');
      }
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-page font-semibold">Create your account</h1>
        <p className="text-meta text-muted">
          One identity for every Hub — no separate logins to remember.
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field
          id="displayName"
          name="displayName"
          label="Display name"
          autoComplete="name"
          required
          maxLength={60}
          error={fieldErrors.displayName}
          placeholder="How people will see you"
        />
        <Field
          id="username"
          name="username"
          label="Username"
          autoComplete="username"
          required
          minLength={3}
          maxLength={32}
          hint="Letters, numbers, dots, hyphens"
          error={fieldErrors.username}
          placeholder="orbit_keeper"
        />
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
          autoComplete="new-password"
          required
          minLength={10}
          hint="At least 10 characters"
          error={fieldErrors.password}
        />
        <Button type="submit" size="lg" loading={loading} loadingLabel="Creating account…">
          Create account
        </Button>
      </form>

      <p className="text-caption text-muted">
        By creating an account you agree to keep the community habitable: no harassment, no
        unsolicited explicit content, no recording a voice room without consent.
      </p>

      <p className="text-meta text-muted">
        Already have an account?{' '}
        <Link href="/sign-in" className="text-link">
          Sign in
        </Link>
      </p>
    </div>
  );
}
