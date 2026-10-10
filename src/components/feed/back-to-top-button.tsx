'use client'

import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'

const SHOW_AFTER_PX = 480

/** Floating button that appears once the page is scrolled down a bit and jumps back to the top. */
export function BackToTopButton() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > SHOW_AFTER_PX)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!visible) return null

  return (
    <button
      type="button"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="fixed bottom-20 right-4 z-30 grid size-11 place-items-center rounded-full border border-border bg-surface text-fg-muted shadow-pop transition-colors hover:text-fg md:bottom-6"
    >
      <ArrowUp size={18} aria-hidden />
    </button>
  )
}
