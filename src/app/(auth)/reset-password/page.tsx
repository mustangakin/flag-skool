import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'

export const metadata: Metadata = {
  title: 'Choose a new password — Flag School',
}

export default async function ResetPasswordPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Choose a new password</h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          {user?.email ? <>For {user.email}</> : 'Open the link from your reset email to continue.'}
        </p>
      </header>
      {user ? (
        <ResetPasswordForm />
      ) : (
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-accent transition-colors hover:text-accent-hover"
        >
          Send me a new reset link
        </Link>
      )}
    </section>
  )
}
