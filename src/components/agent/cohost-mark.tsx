import { Sparkles } from 'lucide-react'

/** Co-Host's avatar: a sparkle on an ink circle (no brand red, no gradient). */
export function CohostMark({ size = 'sm' }: { size?: 'xs' | 'sm' }) {
  const box = size === 'xs' ? 'size-6' : 'size-8'
  return (
    <span aria-hidden className={`grid ${box} shrink-0 place-items-center rounded-full bg-fg text-bg`}>
      <Sparkles size={size === 'xs' ? 13 : 16} />
    </span>
  )
}
