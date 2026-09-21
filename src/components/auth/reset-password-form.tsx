'use client'

import { useActionState } from 'react'
import { resetPassword } from '@/actions/password'
import { Button } from '@/components/ui/button'
import { PasswordInput } from '@/components/ui/password-input'
import { FormAlert } from './form-alert'

export function ResetPasswordForm() {
  const [state, action, isPending] = useActionState(resetPassword, null)

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state?.error?.form && <FormAlert>{state.error.form[0]}</FormAlert>}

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

      <Button type="submit" isLoading={isPending} className="mt-2 w-full">
        Set new password
      </Button>
    </form>
  )
}
