'use client'

import { useEffect, useRef, type ReactNode } from 'react'

type ToolbarPopoverProps = {
  label: string
  onClose: () => void
  children: ReactNode
  className?: string
}

/**
 * A panel that opens above the composer toolbar. Closes on an outside click or
 * Escape; Escape is stopped here so it doesn't also close the whole composer.
 */
export function ToolbarPopover({ label, onClose, children, className = 'w-80' }: ToolbarPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Element | null
      // Clicks on a toolbar button toggle it themselves.
      if (target?.closest('[data-toolbar-button]')) return
      if (panelRef.current && !panelRef.current.contains(target)) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [onClose])

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          // Next hydrates React onto `document`, the same node the Modal listens
          // on, so only stopImmediatePropagation keeps the Modal from closing too.
          e.nativeEvent.stopImmediatePropagation()
          onClose()
        }
      }}
      className={`absolute bottom-full left-0 z-10 mb-2 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-card border border-border bg-surface shadow-pop ${className}`}
    >
      {children}
    </div>
  )
}
