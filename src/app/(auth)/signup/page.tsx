import type { Metadata } from 'next'
import { SignupForm } from '@/components/auth/signup-form'

export const metadata: Metadata = {
  title: 'Create account — Flag School',
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string }>
}) {
  const { redirectTo } = await searchParams
  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-fg">
          Start learning today
        </h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Create your Flag School account — it&apos;s free to join
        </p>
      </header>
      <SignupForm redirectTo={redirectTo} />
    </section>
  )
}
