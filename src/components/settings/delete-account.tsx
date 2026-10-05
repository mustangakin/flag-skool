'use client'

import { useState, useTransition } from 'react'
import { deleteAccount } from '@/actions/profiles'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DELETE_ACCOUNT_CONFIRM } from '@/lib/validations/profile'

/** Danger zone on the account page: permanently deletes the signed-in account. */
export function DeleteAccount() {
  const [isOpen, setIsOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function confirm(typed: string) {
    setError(null)
    startTransition(async () => {
      // On success the action redirects home, so only a failure comes back here.
      const result = await deleteAccount({ confirm: typed })
      if (!result.success) setError(result.error)
    })
  }

  return (
    <section aria-labelledby="delete-account-heading" className="border-t border-border pt-6">
      <h2 id="delete-account-heading" className="text-sm font-semibold text-danger">
        Delete account
      </h2>
      <p className="mt-1 max-w-prose text-xs text-fg-subtle">
        Removes your login, profile and picture for good. Your posts and comments stay, shown as “Deleted
        member”. Your payment history is kept for our records.
      </p>
      <Button variant="danger" size="sm" className="mt-3" onClick={() => setIsOpen(true)}>
        Delete my account
      </Button>

      <ConfirmDialog
        open={isOpen}
        onClose={() => {
          setIsOpen(false)
          setError(null)
        }}
        onConfirm={confirm}
        title="Delete your account?"
        description="This can’t be undone. You’ll lose access to every community and course on this account."
        confirmLabel="Delete account"
        requireText={DELETE_ACCOUNT_CONFIRM}
        isPending={isPending}
        error={error}
      />
    </section>
  )
}
