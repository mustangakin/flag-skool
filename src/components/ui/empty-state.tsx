import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type EmptyStateProps = {
  icon?: LucideIcon
  title: string
  /** One sentence explaining what shows up here. */
  description?: ReactNode
  /** At most one action. */
  action?: ReactNode
  className?: string
}

/** A designed empty state: what goes here, and the one thing to do about it. */
export function EmptyState({ icon: Icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center px-6 py-14 text-center ${className}`.trim()}>
      {Icon && (
        <span className="mb-4 flex size-11 items-center justify-center rounded-full border border-border text-fg-subtle">
          <Icon size={20} aria-hidden />
        </span>
      )}
      <p className="text-title-sm font-semibold text-fg">{title}</p>
      {description && <p className="mt-1.5 max-w-sm text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
