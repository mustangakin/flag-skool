'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { signup } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthDivider, GoogleSignInButton } from './google-sign-in-button'

export function SignupForm({ redirectTo }: { redirectTo?: string }) {
  const [state, action, isPending] = useActionState(signup, null)

  return (
    <div className="flex flex-col gap-5">
      <GoogleSignInButton next={redirectTo} label="Sign up with Google" />
      <AuthDivider />
      <form action={action} className="flex flex-col gap-5" noValidate>
        {redirectTo && <input type="hidden" name="redirectTo" value={redirectTo} />}
        {state?.error?.form && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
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

        <PasswordInput
          label="Password"
          name="password"
          autoComplete="new-password"
          placeholder="••••••••"
          hint="Min. 8 characters, one uppercase, one number"
          error={state?.error?.password}
          required
        />

        <Button type="submit" isLoading={isPending} className="w-full mt-2">
          Create account
        </Button>

        <p className="text-center text-sm text-fg-subtle">
          Already have an account?{' '}
          <Link href="/login" className="text-accent hover:text-accent-hover font-medium transition-colors">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  )
}
