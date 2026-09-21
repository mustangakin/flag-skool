import type { InputHTMLAttributes, ReactNode, Ref } from 'react'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string[]
  hint?: string
  ref?: Ref<HTMLInputElement>
  /** Control rendered inside the right edge of the field (e.g. a show-password toggle). */
  trailing?: ReactNode
}

export function Input({ label, error, hint, id, className = '', ref, trailing, ...props }: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-sm font-medium text-fg-muted"
      >
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          aria-invalid={error ? true : undefined}
          className={`
            h-11 w-full rounded-xl border border-border bg-surface-2 px-4
            text-sm text-fg placeholder:text-fg-subtle
            transition-colors duration-150
            focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent
            disabled:opacity-50
            ${trailing ? 'pr-11' : ''}
            ${error ? 'border-danger focus:border-danger focus:ring-danger' : ''}
            ${className}
          `.trim()}
          {...props}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{trailing}</div>
        )}
      </div>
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
