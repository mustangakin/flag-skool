import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountHeader } from '@/components/layout/account-header'
import { PresencePing } from '@/components/community/presence-ping'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function ProfileLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))
  if (!user) redirect('/login')

  return (
    <div className="min-h-screen bg-bg">
      <PresencePing />
      <AccountHeader userId={user.id} />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  )
}
