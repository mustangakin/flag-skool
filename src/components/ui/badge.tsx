import type { CourseStatus } from '@/types/database'

type BadgeVariant = CourseStatus | 'default'

const variantClasses: Record<BadgeVariant, string> = {
  draft: 'bg-stone-700/60 text-stone-300 border-stone-600',
  published: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  archived: 'bg-red-500/10 text-red-400 border-red-500/20',
  default: 'bg-stone-700/60 text-stone-300 border-stone-600',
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
