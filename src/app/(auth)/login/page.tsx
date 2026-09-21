import type { Metadata } from 'next'
import { FormAlert } from '@/components/auth/form-alert'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Sign in — Flag School',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>
}) {
  const { redirectTo, error } = await searchParams
  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-fg">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Sign in to continue learning
        </p>
      </header>
      {error === 'link-expired' && (
        <div className="mb-5">
          <FormAlert>That link has expired or was already used. Sign in, or request a new one.</FormAlert>
        </div>
      )}
      <LoginForm redirectTo={redirectTo} />
    </section>
  )
}
