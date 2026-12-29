'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { HubVisibility } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

const OPTIONS: Array<{
  value: HubVisibility;
  label: string;
  description: string;
}> = [
  {
    value: 'private',
    label: 'Private',
    description:
      'Only people with an invitation link can join. Private Hubs never appear in Search.',
  },
  {
    value: 'public',
    label: 'Public',
    description:
      'Anyone signed in can find this Hub in Search by name and join it directly.',
  },
];

export function HubVisibilityForm({
  hubId,
  visibility,
}: {
  hubId: string;
  visibility: HubVisibility;
}) {
  const router = useRouter();
  const toast = useToast();
  const [selected, setSelected] = useState<HubVisibility>(visibility);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = selected !== visibility;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return;
    setLoading(true);
    setError(null);
    try {
      await apiFetch(`/hubs/${hubId}`, {
        method: 'PATCH',
        body: JSON.stringify({ visibility: selected }),
      });
      toast.success(
        selected === 'public'
          ? 'This Hub is now public and listed in Search.'
          : 'This Hub is now private and hidden from Search.',
      );
      router.refresh();
    } catch (caught) {
      const message = errorMessage(caught);
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-3">
        <legend className="text-section font-semibold text-ink">Hub visibility</legend>
        <p className="text-meta text-muted">
          Choose whether this Hub appears in Search so people can discover and join it.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((option) => {
            const id = `${hubId}-visibility-${option.value}`;
            const checked = selected === option.value;
            return (
              <label
                key={option.value}
                htmlFor={id}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-sm border p-4 transition-colors',
                  checked
                    ? 'border-accent/50 bg-accent/10 shadow-pressed'
                    : 'border-line/40 bg-canvas hover:bg-hover',
                )}
              >
                <input
                  id={id}
                  type="radio"
                  name="visibility"
                  value={option.value}
                  checked={checked}
                  onChange={() => setSelected(option.value)}
                  className="mt-1 size-4 accent-accent"
                />
                <span className="min-w-0">
                  <span className="block text-meta font-semibold text-ink">{option.label}</span>
                  <span className="mt-1 block text-caption text-muted">{option.description}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error ? (
        <p role="alert" className="rounded-sm border border-danger/40 bg-danger/10 px-3 py-2 text-meta text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" size="sm" loading={loading} disabled={!dirty}>
          Save visibility
        </Button>
        {!dirty ? <span className="text-caption text-muted">No unsaved changes.</span> : null}
      </div>
    </form>
  );
}
