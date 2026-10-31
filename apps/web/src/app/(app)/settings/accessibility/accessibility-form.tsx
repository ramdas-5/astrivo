'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MeDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { applyTheme } from '@/lib/theme';

export function AccessibilityForm({
  preferences,
}: {
  preferences: MeDto['preferences'];
}) {
  const router = useRouter();
  const toast = useToast();

  const [theme, setTheme] = useState(preferences.theme);
  const [reducedMotion, setReducedMotion] = useState(preferences.reducedMotion);
  const [messageDensity, setMessageDensity] = useState(preferences.messageDensity);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      await apiFetch('/api/v1/me', {
        method: 'PATCH',
        body: JSON.stringify({
          preferences: {
            theme,
            reducedMotion,
            messageDensity,
          },
        }),
      });

      applyTheme(theme);
      toast.success('Appearance & accessibility settings updated.');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <SelectField
        label="Color Theme"
        value={theme}
        onChange={(e) => {
          const val = e.target.value as 'dark' | 'light' | 'system';
          setTheme(val);
          applyTheme(val);
        }}
        hint="Astrivo's 'Pressed Signal' design tokens support both warm dark and tactile light surfaces."
        options={[
          { value: 'dark', label: 'Dark — Warm pressed dark canvas' },
          { value: 'light', label: 'Light — High-contrast pressed paper' },
          { value: 'system', label: 'System — Match OS preferences' },
        ]}
      />

      <SelectField
        label="Chat Message Density"
        value={messageDensity}
        onChange={(e) =>
          setMessageDensity(e.target.value as 'comfortable' | 'compact')
        }
        hint="Comfortable provides spacious reading with full avatars. Compact optimizes vertical room space."
        options={[
          { value: 'comfortable', label: 'Comfortable (Default)' },
          { value: 'compact', label: 'Compact' },
        ]}
      />

      <label className="flex items-start gap-3 cursor-pointer rounded-sm border border-line/20 bg-canvas/40 p-4">
        <input
          type="checkbox"
          checked={reducedMotion}
          onChange={(e) => setReducedMotion(e.target.checked)}
          className="mt-1 size-4 rounded accent-accent"
        />
        <div>
          <p className="text-meta font-medium text-ink">Reduce Motion</p>
          <p className="text-caption text-muted">
            Minimize UI transitions, subtle entrance fades, and animated icons. Honors WCAG 2.2 AA.
          </p>
        </div>
      </label>

      <div className="flex justify-start pt-2">
        <Button variant="primary" size="md" type="submit" loading={saving}>
          Save Preferences
        </Button>
      </div>
    </form>
  );
}
