import type { TextareaHTMLAttributes } from 'react'
import { FieldMessage, describedBy, fieldControlClasses, fieldLabelClasses } from './field'

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  error?: string[]
  hint?: string
}

export function Textarea({ label, error, hint, id, className = '', ...props }: TextareaProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, '-')

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={fieldLabelClasses}>
        {label}
      </label>
      <textarea
        id={inputId}
        aria-describedby={describedBy(inputId, error, hint)}
        aria-invalid={error ? true : undefined}
        className={`min-h-28 resize-y px-3.5 py-2.5 leading-relaxed ${fieldControlClasses} ${className}`.trim()}
        {...props}
      />
      <FieldMessage inputId={inputId} error={error} hint={hint} />
    </div>
  )
}
