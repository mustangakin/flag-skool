import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { logout } from '@/actions/auth'
import Link from 'next/link'
import { AccountForm } from '@/components/settings/account-form'
import { ChangePasswordForm } from '@/components/settings/change-password-form'
import { DeleteAccount } from '@/components/settings/delete-account'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = { title: 'Account — Settings' }

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ password?: string }>
}) {
  const { password } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { timezone: true, online_visible: true },
  })
  // Google-only accounts have no password to check, so they set one by email instead.
  const hasPassword = user.identities?.some((i) => i.provider === 'email') ?? false

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mb-1 text-title-lg text-fg">Account</h1>
        <p className="text-sm text-fg-muted">{user.email}</p>
      </div>

      {password === 'reset' && (
        <p role="status" className="rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
          Your new password is saved.
        </p>
      )}

      <AccountForm
        timezone={profile?.timezone ?? 'Africa/Lagos'}
        onlineVisible={profile?.online_visible ?? true}
      />

      <section aria-labelledby="password-heading" className="border-t border-border pt-6">
        <h2 id="password-heading" className="text-sm font-semibold text-fg">Password</h2>
        {hasPassword ? (
          <>
            <p className="mb-4 mt-1 text-xs text-fg-subtle">
              Forgot it?{' '}
              <Link href="/forgot-password" className="text-link hover:underline">Reset it by email</Link>.
            </p>
            <div className="max-w-sm">
              <ChangePasswordForm />
            </div>
          </>
        ) : (
          <p className="mt-1 text-xs text-fg-subtle">
            You sign in with Google. To add a password as well,{' '}
            <Link href="/forgot-password" className="text-link hover:underline">set one by email</Link>.
          </p>
        )}
      </section>

      <div className="border-t border-border pt-6">
        <h2 className="text-sm font-semibold text-fg">Log out of all devices</h2>
        <p className="mt-1 text-xs text-fg-subtle">Ends every active session on this account.</p>
        <form action={logout} className="mt-3">
          <Button variant="secondary" size="sm" type="submit">Log out everywhere</Button>
        </form>
      </div>

      <DeleteAccount />
    </div>
  )
}
