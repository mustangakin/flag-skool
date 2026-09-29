import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

type ChoiceCardProps = {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  selected: boolean
  onSelect: () => void
  disabled?: boolean
  /** Small trailing label, e.g. "Pro". */
  badge?: ReactNode
}

/**
 * One option in a pick-one group (course access, pricing model, privacy). Selected
 * state is an ink border plus a check-free ring so it reads without colour alone.
 */
export function ChoiceCard({ icon: Icon, title, description, selected, onSelect, disabled, badge }: ChoiceCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex w-full items-start gap-3 rounded-card border p-3.5 text-left transition-colors duration-120 disabled:cursor-not-allowed disabled:opacity-50 ${
        selected ? 'border-fg bg-surface ring-1 ring-fg' : 'border-border bg-surface hover:border-border-strong'
      }`}
    >
      {Icon && (
        <span
          className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
            selected ? 'bg-fg text-bg' : 'bg-surface-2 text-fg-muted'
          }`}
        >
          <Icon size={16} aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-sm font-semibold text-fg">
          {title}
          {badge}
        </span>
        {description && <span className="mt-0.5 block text-sm text-fg-muted">{description}</span>}
      </span>
    </button>
  )
}
