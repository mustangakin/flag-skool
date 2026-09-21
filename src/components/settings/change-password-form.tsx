'use client'

import { useActionState } from 'react'
import { changePassword } from '@/actions/password'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'

export function ChangePasswordForm() {
  const [state, action, isPending] = useActionState(changePassword, null)

  return (
    <form action={action} className="space-y-4" noValidate>
      <PasswordInput
        label="Current password"
        name="current_password"
        autoComplete="current-password"
        error={state?.error?.current_password}
        required
      />
      <PasswordInput
        label="New password"
        name="password"
        autoComplete="new-password"
        hint="At least 8 characters, with an uppercase letter and a number."
        error={state?.error?.password}
        required
      />
      <PasswordInput
        label="Confirm new password"
        name="confirm_password"
        autoComplete="new-password"
        error={state?.error?.confirm_password}
        required
      />

      {state?.error?.form && <p role="alert" className="text-sm text-danger">{state.error.form[0]}</p>}
      {state?.success && <p role="status" className="text-sm text-success">Password updated.</p>}
      <Button type="submit" isLoading={isPending}>Change password</Button>
    </form>
  )
}
