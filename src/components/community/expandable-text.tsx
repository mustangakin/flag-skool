'use client'

import { useLayoutEffect, useRef, useState } from 'react'

/** Clamped paragraph with a "See more" toggle that only appears when the text overflows. */
export function ExpandableText({ text, className = '' }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isClamped, setIsClamped] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    if (el && !isExpanded) setIsClamped(el.scrollHeight > el.clientHeight + 1)
  }, [text, isExpanded])

  return (
    <div className={className}>
      <p ref={ref} className={`whitespace-pre-line text-sm text-fg-muted ${isExpanded ? '' : 'line-clamp-4'}`}>
        {text}
      </p>
      {(isClamped || isExpanded) && (
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          aria-expanded={isExpanded}
          className="mt-1 text-sm font-medium text-link hover:underline"
        >
          {isExpanded ? 'See less' : 'See more'}
        </button>
      )}
    </div>
  )
}
