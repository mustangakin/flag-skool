'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'

type Align = 'left' | 'right'

type DropdownProps = {
  trigger: ReactNode
  children: ReactNode
  align?: Align
  menuClassName?: string
  label?: string
}

/**
 * Headless-ish dropdown: renders a trigger button and a floating panel that
 * closes on outside click or Escape. Panel content is provided by the caller.
 */
export function Dropdown({
  trigger,
  children,
  align = 'right',
  menuClassName = '',
  label = 'Open menu',
}: DropdownProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOnClickOutside(ref, () => setOpen(false), open)

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          onClick={() => setOpen(false)}
          className={`absolute z-50 mt-2 min-w-56 overflow-hidden rounded-card border border-border bg-surface shadow-lg ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${menuClassName}`.trim()}
        >
          {children}
        </div>
      )}
    </div>
  )
}

type DropdownItemProps = {
  children: ReactNode
  onSelect?: () => void
  href?: string
}

/** A single row in a dropdown menu. Use inside <Dropdown>. */
export function DropdownItem({ children, onSelect }: DropdownItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-fg transition-colors hover:bg-surface-2"
    >
      {children}
    </button>
  )
}
