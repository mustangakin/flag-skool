import type { Metadata } from 'next'
import { LoginForm } from '@/components/auth/login-form'

export const metadata: Metadata = {
  title: 'Sign in — Flag School',
}

export default function LoginPage() {
  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Welcome back
        </h1>
        <p className="mt-1.5 text-sm text-stone-400">
          Sign in to continue learning
        </p>
      </header>
      <LoginForm />
    </section>
  )
}
