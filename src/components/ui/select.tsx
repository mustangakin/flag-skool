import type { SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { FieldMessage, describedBy, fieldControlClasses, fieldLabelClasses } from './field'

type SelectOption = { value: string; label: string }

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  options: SelectOption[]
  placeholder?: string
  error?: string[]
  hint?: string
}

export function Select({
  label,
  options,
  placeholder,
  error,
  hint,
  id,
  className = '',
  ...props
}: SelectProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={fieldLabelClasses}>
        {label}
      </label>
      <div className="relative">
        <select
          id={inputId}
          aria-describedby={describedBy(inputId, error, hint)}
          aria-invalid={error ? true : undefined}
          className={`h-11 appearance-none pl-3.5 pr-10 ${fieldControlClasses} ${className}`.trim()}
          {...props}
        >
          {placeholder && (
            <option value="" className="bg-surface">
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-surface">
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden
          className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-fg-subtle"
        />
      </div>
      <FieldMessage inputId={inputId} error={error} hint={hint} />
    </div>
  )
}
