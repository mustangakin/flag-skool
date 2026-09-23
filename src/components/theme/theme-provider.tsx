'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react'
import { useServerInsertedHTML } from 'next/navigation'
import { setThemePreference } from '@/actions/theme'
import {
  THEME_STORAGE_KEY,
  isTheme,
  resolveTheme,
  themeInitScript,
  type Theme,
} from '@/lib/theme'

type ThemeContextValue = {
  theme: Theme
  resolved: 'light' | 'dark'
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const THEME_EVENT = 'flag-theme-change'

function subscribe(callback: () => void): () => void {
  window.addEventListener('storage', callback)
  window.addEventListener(THEME_EVENT, callback)
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  mq.addEventListener('change', callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(THEME_EVENT, callback)
    mq.removeEventListener('change', callback)
  }
}

function getStoredTheme(): Theme {
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
  return isTheme(stored) ? stored : 'system'
}

function prefersDark(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function applyTheme(pref: Theme): void {
  document.documentElement.setAttribute('data-theme', resolveTheme(pref, prefersDark()))
}

type ThemeProviderProps = {
  children: React.ReactNode
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  // No-flash theme init: injected straight into the SSR stream, outside the
  // React tree, so it runs before hydration without React treating it as a
  // component (which is what triggers the "script tag" warning).
  useServerInsertedHTML(() => (
    <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
  ))

  // Read the stored preference as an external store — no setState-in-effect,
  // no hydration mismatch (server snapshot is always 'system').
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    getStoredTheme,
    () => 'system',
  )

  // Keep the <html data-theme> attribute in sync when the preference or the OS
  // setting changes (syncing an external system — the DOM — is what effects are for).
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const setTheme = useCallback((next: Theme) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, next)
    applyTheme(next)
    window.dispatchEvent(new Event(THEME_EVENT))
    void setThemePreference(next)
  }, [])

  const resolved = resolveTheme(theme, prefersDark())

  return (
    <ThemeContext.Provider value={{ theme, resolved, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return ctx
}
