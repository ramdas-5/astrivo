'use client';

import { useEffect } from 'react';
import { applyDisplayPreferences } from '@/lib/theme';
import type { MeDto } from '@astrivo/contracts';

/**
 * Aligns the document theme with the signed-in account's saved preferences so
 * the choice follows the person across devices, not just one browser.
 */
export function PreferencesSync({ preferences }: { preferences: MeDto['preferences'] }) {
  useEffect(() => {
    applyDisplayPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (preferences.theme !== 'system') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyDisplayPreferences(preferences);
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, [preferences]);

  return null;
}
