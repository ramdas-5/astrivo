'use client';

import { useEffect } from 'react';
import { applyDisplayPreferences } from '@/lib/theme';
import type { MeDto } from '@astrivo/contracts';

/**
 * Applies the signed-in account's density and reduced-motion preferences, and
 * keeps the document locked to Astrivo's single light palette.
 */
export function PreferencesSync({ preferences }: { preferences: MeDto['preferences'] }) {
  useEffect(() => {
    applyDisplayPreferences(preferences);
  }, [preferences]);

  return null;
}
