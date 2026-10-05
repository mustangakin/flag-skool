'use client'

import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import { useOnClickOutside } from '@/hooks/use-on-click-outside'

type Align = 'left' | 'right'

type DropdownProps = {
  trigger: ReactNode
  children: ReactNode
  align?: Align
  menuClassName?: string
  label?: string
}

// Lets menu items close the panel on their OWN click, instead of a blanket
// container handler. A container-level onClick unmounts the panel in the same
// click tick, which cancels a native <form> submit (e.g. sign out) before the
// browser dispatches it — so navigation/actions must own their own close.
const DropdownCloseContext = createContext<() => void>(() => {})

/** Close the enclosing <Dropdown> — call from a menu item's onClick. */
export function useDropdownClose(): () => void {
  return useContext(DropdownCloseContext)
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
        <DropdownCloseContext.Provider value={() => setOpen(false)}>
          <div
            role="menu"
            className={`absolute z-50 mt-2 min-w-56 overflow-hidden rounded-card border border-border bg-surface p-1 shadow-pop ${
              align === 'right' ? 'right-0' : 'left-0'
            } ${menuClassName}`.trim()}
          >
            {children}
          </div>
        </DropdownCloseContext.Provider>
      )}
    </div>
  )
}

type DropdownItemProps = {
  children: ReactNode
  onSelect?: () => void
  href?: string
  /** Destructive action (delete): tinted with the danger token. */
  danger?: boolean
}

/** A single row in a dropdown menu. Use inside <Dropdown>. */
export function DropdownItem({ children, onSelect, danger = false }: DropdownItemProps) {
  const close = useDropdownClose()
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onSelect?.()
        close()
      }}
      className={`flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm transition-colors ${
        danger ? 'text-danger hover:bg-danger/10' : 'text-fg hover:bg-surface-2'
      }`}
    >
      {children}
    </button>
  )
}
