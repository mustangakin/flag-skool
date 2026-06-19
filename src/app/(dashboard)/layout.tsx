import type { ReactNode } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Navbar } from '@/components/layout/navbar'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient()
  const { data: { user } = { user: null } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }))

  if (!user) redirect('/login')

  return (
    <>
      <Navbar />
      <div className="min-h-screen bg-stone-950">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </div>
      </div>
    </>
  )
}
