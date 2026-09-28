import type { HTMLAttributes } from 'react'

type CardProps = HTMLAttributes<HTMLDivElement> & {
  as?: 'div' | 'section' | 'article'
  /** Clickable cards only: border strengthens on hover. Never lift or scale. */
  interactive?: boolean
}

/**
 * A discrete object (a course, an event, a community). Border only, no resting
 * shadow. Lists of rows are not cards: use ListRow / divide-y instead.
 */
export function Card({
  as: Tag = 'div',
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <Tag
      className={`rounded-card border border-border bg-surface ${
        interactive ? 'transition-colors hover:border-border-strong' : ''
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </Tag>
  )
}
