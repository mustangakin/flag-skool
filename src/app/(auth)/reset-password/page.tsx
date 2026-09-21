import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { isRecentRecovery } from '@/lib/password-recovery'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'

export const metadata: Metadata = {
  title: 'Choose a new password — Flag School',
}

const LINK_CLASS = 'text-sm font-medium text-accent transition-colors hover:text-accent-hover'

export default async function ResetPasswordPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  const canReset = isRecentRecovery(claims?.amr)

  let subtitle = 'Open the link from your reset email to continue.'
  if (canReset && claims?.email) subtitle = `For ${claims.email}`
  else if (claims) subtitle = 'You are signed in. Change your password from your account settings instead.'

  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Choose a new password</h1>
        <p className="mt-1.5 text-sm text-fg-muted">{subtitle}</p>
      </header>
      {canReset ? (
        <ResetPasswordForm />
      ) : claims ? (
        <Link href="/settings/account" className={LINK_CLASS}>
          Go to account settings
        </Link>
      ) : (
        <Link href="/forgot-password" className={LINK_CLASS}>
          Send me a new reset link
        </Link>
      )}
    </section>
  )
}
