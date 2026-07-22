'use client'

import { useTheme } from './theme-provider'
import { THEMES, type Theme } from '@/lib/theme'

const LABELS: Record<Theme, string> = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
}

/** Segmented Light/Dark/System control. Used in the settings Theme page. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="inline-flex rounded-xl border border-border bg-surface-2 p-1"
    >
      {THEMES.map((option) => {
        const isActive = theme === option
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => setTheme(option)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-accent text-accent-fg'
                : 'text-fg-muted hover:text-fg'
            }`}
          >
            {LABELS[option]}
          </button>
        )
      })}
    </div>
  )
}
