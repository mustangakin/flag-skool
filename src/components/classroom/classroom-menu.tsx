'use client'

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
      <div role="menu" className={`absolute z-40 w-48 rounded-xl border border-border bg-surface p-1.5 text-sm shadow-pop ${className}`}>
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
      className={`w-full rounded-lg px-3 py-2 text-left font-semibold transition-colors ${
        danger ? 'text-danger hover:bg-danger/10' : 'text-fg hover:bg-surface-2'
      }`}
    >
      {children}
    </button>
  )
}

export function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="size-4" aria-hidden>
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  )
}
