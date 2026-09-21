import type { ReactNode } from 'react'

const TONES = {
  danger: 'border-danger/30 bg-danger/10 text-danger',
  success: 'border-success/30 bg-success/10 text-success',
} as const

/** Boxed message at the top of an auth form. */
export function FormAlert({ tone = 'danger', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}>
      {children}
    </div>
  )
}
