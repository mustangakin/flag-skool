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
      <label htmlFor={inputId} className="text-sm font-medium text-stone-300">
        {label}
      </label>
      <select
        id={inputId}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        aria-invalid={error ? true : undefined}
        className={`
          h-11 w-full rounded-xl border border-stone-700 bg-stone-800/60 px-4
          text-sm text-stone-100
          transition-colors duration-150
          focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400
          disabled:opacity-50
          ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : ''}
          ${className}
        `.trim()}
        {...props}
      >
        {placeholder && (
          <option value="" className="bg-stone-900">
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} className="bg-stone-900">
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-red-400" role="alert">
          {error[0]}
        </p>
      )}
      {!error && hint && (
        <p id={`${inputId}-hint`} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
    </div>
  )
}
