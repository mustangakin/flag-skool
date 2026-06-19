'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { signup } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function SignupForm() {
  const [state, action, isPending] = useActionState(signup, null)

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state?.error?.form && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
        >
          {state.error.form[0]}
        </div>
      )}

      <Input
        label="Full name"
        name="full_name"
        type="text"
        autoComplete="name"
        placeholder="Mustang Adeyemi"
        error={state?.error?.full_name}
        required
      />

      <Input
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={state?.error?.email}
        required
      />

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="••••••••"
        hint="Min. 8 characters, one uppercase, one number"
        error={state?.error?.password}
        required
      />

      <Button type="submit" isLoading={isPending} className="w-full mt-2">
        Create account
      </Button>

      <p className="text-center text-sm text-stone-500">
        Already have an account?{' '}
        <Link href="/login" className="text-amber-400 hover:text-amber-300 font-medium transition-colors">
          Sign in
        </Link>
      </p>
    </form>
  )
}
