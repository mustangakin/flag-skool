'use client'

import { useEffect } from 'react'

interface EditorModalProps {
  title: string
  confirmLabel?: string
  confirmDisabled?: boolean
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
  children: React.ReactNode
}

/** Small Skool-style dialog used by the page editor (Add link, Video, Add resource link). */
export function EditorModal({
  title,
  confirmLabel = 'Add',
  confirmDisabled = false,
  error,
  onConfirm,
  onCancel,
  children,
}: EditorModalProps) {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          if (!confirmDisabled) onConfirm()
        }}
        className="w-full max-w-sm rounded-card border border-border bg-surface p-6 shadow-pop"
      >
        <h3 className="text-lg font-bold text-fg">{title}</h3>
        <div className="mt-4 space-y-3">{children}</div>
        {error && <p className="mt-3 text-xs font-medium text-danger">{error}</p>}
        <div className="mt-6 flex justify-end gap-2 text-xs font-bold uppercase tracking-wider">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-fg-muted transition-colors hover:text-fg"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={confirmDisabled}
            className="rounded-lg bg-accent px-5 py-2 text-accent-fg transition-colors hover:bg-accent-hover disabled:bg-surface-2 disabled:text-fg-subtle"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}

/** Labelled text field for EditorModal, with an optional character counter. */
export function EditorField({
  label,
  value,
  onChange,
  maxLength,
  autoFocus,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  maxLength?: number
  autoFocus?: boolean
  type?: 'text' | 'url'
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        maxLength={maxLength}
        autoFocus={autoFocus}
        className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-sm text-fg outline-none placeholder:text-fg-subtle focus:border-accent"
      />
      {maxLength && (
        <span className="mt-1 block text-right text-[11px] text-fg-subtle">
          {value.length} / {maxLength}
        </span>
      )}
    </label>
  )
}
