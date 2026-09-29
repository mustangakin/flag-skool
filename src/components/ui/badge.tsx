import type { CourseStatus } from '@/types/database'

type BadgeVariant = CourseStatus | 'default'

// Neutral by default; semantic colour only for status, always with its word.
const variantClasses: Record<BadgeVariant, string> = {
  draft: 'bg-surface-2 text-fg-muted',
  published: 'bg-success/12 text-success',
  archived: 'bg-danger/10 text-danger',
  default: 'bg-surface-2 text-fg-muted',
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
      className={`inline-flex h-6 items-center rounded-md px-2 text-caption font-semibold ${variantClasses[variant]}`}
    >
      {children ?? labels[variant]}
    </span>
  )
}
