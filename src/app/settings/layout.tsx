import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountHeader } from '@/components/layout/account-header'
import { SettingsNav } from '@/components/settings/settings-nav'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) redirect('/login')

  return (
    <div className="min-h-screen bg-bg">
      <AccountHeader userId={user.id} />
      <div className="mx-auto grid max-w-4xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[200px_1fr]">
        <aside>
          <SettingsNav />
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}
