import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { FieldMessage, describedBy, fieldControlClasses, fieldLabelClasses } from './field'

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
      <label htmlFor={inputId} className={fieldLabelClasses}>
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          aria-describedby={describedBy(inputId, error, hint)}
          aria-invalid={error ? true : undefined}
          className={`h-11 px-3.5 ${fieldControlClasses} ${trailing ? 'pr-11' : ''} ${className}`.trim()}
          {...props}
        />
        {trailing && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{trailing}</div>
        )}
      </div>
      <FieldMessage inputId={inputId} error={error} hint={hint} />
    </div>
  )
}
