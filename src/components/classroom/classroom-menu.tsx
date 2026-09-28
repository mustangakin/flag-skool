'use client'

import { Ellipsis } from 'lucide-react'

/** Dropdown used across the classroom (editor ADD menu, video menu, sidebar … menus). */
export function Menu({
  onClose,
  className,
  children,
}: {
  onClose: () => void
  className: string
  children: React.ReactNode
}) {
  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} aria-hidden />
      <div role="menu" className={`absolute z-40 w-52 rounded-card border border-border bg-surface p-1 text-sm shadow-pop ${className}`}>
        {children}
      </div>
    </>
  )
}

export function MenuItem({
  onClick,
  danger = false,
  children,
}: {
  onClick: () => void
  danger?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex min-h-9 w-full items-center rounded-md px-2.5 text-left transition-colors ${
        danger ? 'text-danger hover:bg-danger/10' : 'text-fg hover:bg-surface-2'
      }`}
    >
      {children}
    </button>
  )
}

export function DotsIcon() {
  return <Ellipsis size={18} aria-hidden />
}
