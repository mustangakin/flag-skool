import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: ReactNode
  /** One short line under the title. */
  description?: ReactNode
  /** Right-aligned actions (a primary button, a filter). Same place on every page. */
  actions?: ReactNode
  className?: string
}

/**
 * The one page-title bar used across the app: title left in the display face,
 * actions right. Every screen gets exactly one, in the same position.
 */
export function PageHeader({ title, description, actions, className = '' }: PageHeaderProps) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-x-6 gap-y-3 ${className}`.trim()}>
      <div className="min-w-0">
        <h1 className="text-title-lg text-fg">{title}</h1>
        {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}
