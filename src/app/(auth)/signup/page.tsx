import type { Metadata } from 'next'
import { SignupForm } from '@/components/auth/signup-form'

export const metadata: Metadata = {
  title: 'Create account — Flag School',
}

export default function SignupPage() {
  return (
    <section>
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Start learning today
        </h1>
        <p className="mt-1.5 text-sm text-stone-400">
          Create your Flag School account — it&apos;s free to join
        </p>
      </header>
      <SignupForm />
    </section>
  )
}
