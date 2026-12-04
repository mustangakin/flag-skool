'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { login } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { AuthDivider, GoogleSignInButton } from './google-sign-in-button'

export function LoginForm({ redirectTo }: { redirectTo?: string }) {
  const [state, action, isPending] = useActionState(login, null)

  return (
    <div className="flex flex-col gap-5">
      <GoogleSignInButton next={redirectTo} />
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
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={state?.error?.email}
          required
        />

        <div className="flex flex-col gap-1.5">
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="current-password"
            placeholder="••••••••"
            error={state?.error?.password}
            required
          />
          <Link
            href="/forgot-password"
            className="self-end text-xs text-fg-muted hover:text-accent transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" isLoading={isPending} className="w-full mt-2">
          Sign in
        </Button>

        <p className="text-center text-sm text-fg-subtle">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-accent hover:text-accent-hover font-medium transition-colors">
            Create one
          </Link>
        </p>
      </form>
    </div>
  )
}
