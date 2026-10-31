export type ThemePreference = 'dark' | 'light' | 'system';

export function applyTheme(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const dark =
    theme === 'dark' ||
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  try {
    localStorage.setItem('astrivo-theme', theme);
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
