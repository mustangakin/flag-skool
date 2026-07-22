import type { CourseStatus } from '@/types/database'

type BadgeVariant = CourseStatus | 'default'

const variantClasses: Record<BadgeVariant, string> = {
  draft: 'bg-surface-2 text-fg-muted border-border',
  published: 'bg-success/15 text-success border-success/30',
  archived: 'bg-danger/10 text-danger border-danger/20',
  default: 'bg-surface-2 text-fg-muted border-border',
}

const labels: Record<BadgeVariant, string> = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
  default: 'Unknown',
}

type BadgeProps = {
  variant?: BadgeVariant
  children?: React.ReactNode
}

export function Badge({ variant = 'default', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantClasses[variant]}`}
    >
      {children ?? labels[variant]}
    </span>
  )
}
