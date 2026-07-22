import type { SelectHTMLAttributes } from 'react'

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
      <label htmlFor={inputId} className="text-sm font-medium text-fg-muted">
        {label}
      </label>
      <select
        id={inputId}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        aria-invalid={error ? true : undefined}
        className={`
          h-11 w-full rounded-xl border border-border bg-surface-2 px-4
          text-sm text-fg
          transition-colors duration-150
          focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent
          disabled:opacity-50
          ${error ? 'border-danger focus:border-danger focus:ring-danger' : ''}
          ${className}
        `.trim()}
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
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-danger" role="alert">
          {error[0]}
        </p>
      )}
      {!error && hint && (
        <p id={`${inputId}-hint`} className="text-xs text-fg-subtle">
          {hint}
        </p>
      )}
    </div>
  )
}
