/** Shared theme constants + the pre-hydration script that sets the theme before paint. */

export const THEME_STORAGE_KEY = 'flag-theme'

export type Theme = 'light' | 'dark' | 'system'

export const THEMES: readonly Theme[] = ['light', 'dark', 'system'] as const

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value)
}

/**
 * Resolve the concrete theme ('light' | 'dark') to apply, given the stored
 * preference and the system preference. 'system' follows the OS.
 */
export function resolveTheme(pref: Theme, prefersDark: boolean): 'light' | 'dark' {
  if (pref === 'system') return prefersDark ? 'dark' : 'light'
  return pref
}

/**
 * Inline script string, injected into <head>, that applies the stored theme to
 * <html data-theme> before React hydrates. Prevents a flash of the wrong theme.
 * Kept dependency-free and self-contained since it runs as raw text.
 */
export function themeInitScript(storageKey: string = THEME_STORAGE_KEY): string {
  // Only the storage read is guarded: if it throws (blocked storage), the
  // system preference still applies, so [data-theme] is always set before paint.
  return `(function(){var p=null;try{p=localStorage.getItem('${storageKey}');}catch(e){}try{var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var t=p==='light'||p==='dark'?p:(d?'dark':'light');document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`
}
