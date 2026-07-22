import type { Metadata } from 'next'
import { ThemeToggle } from '@/components/theme/theme-toggle'

export const metadata: Metadata = { title: 'Theme — Settings' }

export default function ThemeSettingsPage() {
  return (
    <div>
      <h1 className="mb-2 text-xl font-bold text-fg">Theme</h1>
      <p className="mb-6 text-sm text-fg-muted">Choose how Flag Skool looks.</p>
      <ThemeToggle />
    </div>
  )
}
