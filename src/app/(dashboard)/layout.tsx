import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Navbar } from '@/components/layout/navbar'

// Login-gated pages: keep them out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  if (!user) redirect('/login')

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-bg">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </div>
      </div>
    </>
  )
}
