import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Sign in — Flag School',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>
}) {
  const { redirectTo } = await searchParams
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
      <LoginForm redirectTo={redirectTo} />
    </section>
  )
}
