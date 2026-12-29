export type ThemePreference = 'dark' | 'light' | 'system';

export function applyTheme(_theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  // Astrivo ships a single, consistent light palette. Previously saved dark or
  // system preferences are normalised to light so the UI never flips mid-session.
  document.documentElement.dataset.theme = 'light';
  try {
    localStorage.setItem('astrivo-theme', 'light');
  } catch {
    /* storage may be unavailable in private modes */
  }
}

export function applyDensity(density: 'comfortable' | 'compact'): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.density = density;
  try {
    localStorage.setItem('astrivo-density', density);
  } catch {
    /* ignore */
  }
}

export function applyReducedMotion(reduced: boolean): void {
  if (typeof document === 'undefined') return;
  if (reduced) {
    document.documentElement.dataset.reducedMotion = 'true';
  } else {
    delete document.documentElement.dataset.reducedMotion;
  }
  try {
    localStorage.setItem('astrivo-reduced-motion', String(reduced));
  } catch {
    /* ignore */
  }
}

export function applyDisplayPreferences(preferences: {
  theme: ThemePreference;
  messageDensity: 'comfortable' | 'compact';
  reducedMotion: boolean;
}): void {
  applyTheme(preferences.theme);
  applyDensity(preferences.messageDensity);
  applyReducedMotion(preferences.reducedMotion);
}
