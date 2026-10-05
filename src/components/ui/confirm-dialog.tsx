'use client'

import { useId, useState, type ReactNode } from 'react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { FieldMessage, fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'

type ConfirmDialogProps = {
  open: boolean
  onClose: () => void
  /** Receives the typed confirmation text when `requireText` is set. */
  onConfirm: (typed: string) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  isPending?: boolean
  /** Shown under the description when the action failed. */
  error?: string | null
  /** When set, the confirm button stays disabled until this exact word is typed. */
  requireText?: string
}

/** Destructive-action confirmation: a small modal with Cancel and a danger button. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete',
  isPending = false,
  error,
  requireText,
}: ConfirmDialogProps) {
  const titleId = useId()
  const inputId = useId()
  const [typed, setTyped] = useState('')
  const isTextMissing = Boolean(requireText) && typed.trim() !== requireText

  function close() {
    if (isPending) return
    setTyped('')
    onClose()
  }

  return (
    <Modal open={open} onClose={close} labelledBy={titleId} className="max-w-[420px]">
      <div className="p-5 sm:p-6">
        <h2 id={titleId} className="text-title-sm font-semibold text-fg">
          {title}
        </h2>
        {description && <div className="mt-2 text-sm text-fg-muted">{description}</div>}

        {requireText && (
          <div className="mt-4 space-y-1.5">
            <label htmlFor={inputId} className={fieldLabelClasses}>
              Type <span className="font-semibold">{requireText}</span> to confirm
            </label>
            <input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className={`${fieldControlClasses} h-11 px-3`}
            />
          </div>
        )}

        {error && (
          <div className="mt-3">
            <FieldMessage inputId={`${inputId}-action`} error={[error]} />
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={close} disabled={isPending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => onConfirm(typed.trim())} isLoading={isPending} disabled={isTextMissing}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

type NoticeDialogProps = {
  message: string | null
  onClose: () => void
  title?: string
}

/** A one-button notice for an action that could not complete (e.g. the pin limit). */
export function NoticeDialog({ message, onClose, title = 'Couldn’t do that' }: NoticeDialogProps) {
  const titleId = useId()
  return (
    <Modal open={message !== null} onClose={onClose} labelledBy={titleId} className="max-w-[420px]">
      <div className="p-5 sm:p-6">
        <h2 id={titleId} className="text-title-sm font-semibold text-fg">
          {title}
        </h2>
        <p className="mt-2 text-sm text-fg-muted">{message}</p>
        <div className="mt-6 flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            OK
          </Button>
        </div>
      </div>
    </Modal>
  )
}
