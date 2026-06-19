'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { login } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function LoginForm() {
  const [state, action, isPending] = useActionState(login, null)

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
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={state?.error?.email}
        required
      />

      <div className="flex flex-col gap-1.5">
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          error={state?.error?.password}
          required
        />
        <Link
          href="/forgot-password"
          className="self-end text-xs text-stone-400 hover:text-amber-400 transition-colors"
        >
          Forgot password?
        </Link>
      </div>

      <Button type="submit" isLoading={isPending} className="w-full mt-2">
        Sign in
      </Button>

      <p className="text-center text-sm text-stone-500">
        Don&apos;t have an account?{' '}
        <Link href="/signup" className="text-amber-400 hover:text-amber-300 font-medium transition-colors">
          Create one
        </Link>
      </p>
    </form>
  )
}
