import type { HTMLAttributes } from 'react'

type CardProps = HTMLAttributes<HTMLDivElement> & {
  as?: 'div' | 'section' | 'article'
}

/** Surface panel: hairline border + subtle elevation, consistent radius. */
export function Card({ as: Tag = 'div', className = '', children, ...props }: CardProps) {
  return (
    <Tag
      className={`rounded-card border border-border bg-surface shadow-card ${className}`.trim()}
      {...props}
    >
      {children}
    </Tag>
  )
}
