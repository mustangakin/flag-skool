import type { Metadata } from 'next'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export const metadata: Metadata = {
  title: 'Reset your password — Flag School',
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>
}) {
  const { expired } = await searchParams
  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Forgot your password?</h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Enter your email and we&apos;ll send you a link to choose a new one.
        </p>
      </header>
      <ForgotPasswordForm isExpired={expired === '1'} />
    </section>
  )
}
