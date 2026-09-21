'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { requestPasswordReset } from '@/actions/password'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormAlert } from './form-alert'

export function ForgotPasswordForm({ isExpired }: { isExpired: boolean }) {
  const [state, action, isPending] = useActionState(requestPasswordReset, null)

  if (state?.success) {
    return (
      <div className="flex flex-col gap-5">
        <FormAlert tone="success">
          If an account uses that email, a reset link is on its way. It can take a minute or two, so check spam too.
        </FormAlert>
        <p className="text-sm text-fg-muted">
          Open the link in this browser. It expires after an hour.
        </p>
        <Link href="/login" className="text-sm font-medium text-accent transition-colors hover:text-accent-hover">
          Back to sign in
        </Link>
      </div>
    )
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {isExpired && !state && (
        <FormAlert>
          That reset link has expired or was opened in a different browser. Request a new one below.
        </FormAlert>
      )}
      {state?.error?.form && <FormAlert>{state.error.form[0]}</FormAlert>}

      <Input
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={state?.error?.email}
        required
      />

      <Button type="submit" isLoading={isPending} className="mt-2 w-full">
        Send reset link
      </Button>

      <p className="text-center text-sm text-fg-subtle">
        Remembered it?{' '}
        <Link href="/login" className="font-medium text-accent transition-colors hover:text-accent-hover">
          Sign in
        </Link>
      </p>
    </form>
  )
}
