import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { logout } from '@/actions/auth'
import { AccountForm } from '@/components/settings/account-form'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Account — Settings' }

export default async function AccountSettingsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { timezone: true, online_visible: true },
  })

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-1 text-xl font-bold text-fg">Account</h1>
        <p className="text-sm text-fg-muted">{user.email}</p>
      </div>

      <AccountForm
        timezone={profile?.timezone ?? 'Africa/Lagos'}
        onlineVisible={profile?.online_visible ?? true}
      />

      <div className="border-t border-border pt-6">
        <h2 className="text-sm font-semibold text-fg">Log out of all devices</h2>
        <p className="mt-1 text-xs text-fg-subtle">Ends every active session on this account.</p>
        <form action={logout} className="mt-3">
          <Button variant="secondary" size="sm" type="submit">Log out everywhere</Button>
        </form>
      </div>
    </div>
  )
}
