import { useCallback, useEffect, useState } from 'react';

/** auto = follow the device; light = "Morning edition"; dark = "Night edition". */
export type ThemeChoice = 'auto' | 'light' | 'dark';

const KEY = 'quote-library:theme';
const ORDER: ThemeChoice[] = ['auto', 'light', 'dark'];
export const THEME_LABELS: Record<ThemeChoice, string> = {
  auto: 'Auto edition',
  light: 'Morning edition',
  dark: 'Night edition',
};

export function readTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    /* ignore */
  }
  return 'auto';
}

/** Sets <html data-theme> (absent for auto) and the browser/phone UI colour to match. */
export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', choice);
  const dark = choice === 'dark' || (choice === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#14130f' : '#f3eee3'));
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(readTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      if (theme === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
    if (theme !== 'auto') return;
    // In Auto, follow the device if it switches while the app is open.
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyTheme('auto');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [theme]);

  const cycle = useCallback(() => setTheme((t) => ORDER[(ORDER.indexOf(t) + 1) % ORDER.length]), []);
  return { theme, cycle };
}
