import { CircleAlert } from 'lucide-react'

/**
 * Shared form-control styling for Input, Textarea and Select: 16px text (no iOS
 * zoom), a 3:1 input boundary, radius nested inside the 10px card radius.
 */
export const fieldControlClasses =
  'w-full rounded-lg border border-input bg-surface text-base text-fg placeholder:text-fg-subtle ' +
  'transition-colors duration-120 hover:border-fg-subtle ' +
  'focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15 ' +
  'disabled:cursor-not-allowed disabled:opacity-50 ' +
  'aria-invalid:border-danger aria-invalid:focus:ring-danger/15'

/** Wrapper for a control with a fixed prefix or suffix (₦, "days"): the wrapper takes the border and focus ring. */
export const fieldAffixClasses =
  'flex items-center rounded-lg border border-input bg-surface transition-colors duration-120 hover:border-fg-subtle ' +
  'focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15'

/** The bare input inside a fieldAffixClasses wrapper. */
export const fieldAffixInputClasses =
  'h-11 w-full min-w-0 bg-transparent text-base tabular-nums text-fg placeholder:text-fg-subtle focus:outline-none md:text-sm'

export const fieldLabelClasses = 'text-sm font-medium text-fg'

type FieldMessageProps = {
  inputId: string
  error?: string[]
  hint?: string
}

/** Error (with icon, announced) or hint line under a form control. */
export function FieldMessage({ inputId, error, hint }: FieldMessageProps) {
  if (error) {
    return (
      <p id={`${inputId}-error`} className="flex items-center gap-1.5 text-sm text-danger" role="alert">
        <CircleAlert size={16} aria-hidden className="shrink-0" />
        {error[0]}
      </p>
    )
  }
  if (hint) {
    return (
      <p id={`${inputId}-hint`} className="text-sm text-fg-subtle">
        {hint}
      </p>
    )
  }
  return null
}

export function describedBy(inputId: string, error?: string[], hint?: string): string | undefined {
  if (error) return `${inputId}-error`
  if (hint) return `${inputId}-hint`
  return undefined
}
