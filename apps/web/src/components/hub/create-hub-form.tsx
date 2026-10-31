'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, FormError, SelectField, TextAreaField } from '@/components/ui/field';

export function CreateHubForm({ emailVerified }: { emailVerified: boolean }) {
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
      const hub = await apiFetch<{ id: string }>('/hubs', {
        method: 'POST',
        body: JSON.stringify({
          name: String(data.get('name') ?? ''),
          description: String(data.get('description') ?? ''),
          visibility: String(data.get('visibility') ?? 'private'),
        }),
      });
      router.push(`/h/${hub.id}`);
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
        setError('Could not create the Hub. Check your connection and try again.');
      }
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <FormError message={error} />
      {!emailVerified ? (
        <p className="rounded-sm border border-warning/50 bg-warning/10 px-3 py-2 text-meta text-warning">
          Verify your email before creating a Hub.
        </p>
      ) : null}
      <Field
        id="name"
        name="name"
        label="Hub name"
        required
        minLength={2}
        maxLength={60}
        error={fieldErrors.name}
        placeholder="Night Shift"
      />
      <TextAreaField
        id="description"
        name="description"
        label="Description"
        hint="Optional, 280 characters"
        maxLength={280}
        error={fieldErrors.description}
        placeholder="What happens here, and who is it for?"
      />
      <SelectField
        id="visibility"
        name="visibility"
        label="Visibility"
        defaultValue="private"
        hint="Public Hubs can be discovered and joined by anyone."
        error={fieldErrors.visibility}
      >
        <option value="private">Private — invite only</option>
        <option value="public">Public — discoverable</option>
      </SelectField>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" size="lg" loading={loading} loadingLabel="Creating Hub…" disabled={!emailVerified}>
          Create Hub
        </Button>
        <Button type="button" variant="quiet" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
      <p className="text-caption text-muted">
        Every Hub starts with a #general text room and a Lounge voice room. You become the Owner.
      </p>
    </form>
  );
}
