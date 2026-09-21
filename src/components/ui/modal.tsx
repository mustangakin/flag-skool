'use client'

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type ModalProps = {
  open: boolean
  onClose: () => void
  children: ReactNode
  title?: string
  labelledBy?: string
  /** Width of the panel; defaults to max-w-xl. */
  className?: string
}

const noopSubscribe = () => () => {}

/** Portal-based modal dialog. Closes on backdrop click and Escape. */
export function Modal({ open, onClose, children, title, labelledBy, className = 'max-w-xl' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  // The portal needs document.body, so render nothing on the server and during
  // hydration; a modal that is open on first load (e.g. ?event=) then appears.
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open, onClose])

  if (!open || !isClient) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-labelledby={labelledBy}
        className={`mt-8 w-full ${className} rounded-card border border-border bg-surface shadow-2xl`}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
