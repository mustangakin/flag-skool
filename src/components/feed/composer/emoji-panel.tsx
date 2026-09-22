'use client'

import { useEffect, useRef } from 'react'

/**
 * emoji-mart's picker, as Skool uses: search with a skin-tone dot, category
 * tabs, "Frequently used" first. It's a web component, loaded (with its emoji
 * data) only when the panel opens, so it never weighs down page loads.
 */
export function EmojiPanel({ onPick }: { onPick: (emoji: string) => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  // The picker is created once; keep the latest callback without recreating it.
  const onPickRef = useRef(onPick)
  useEffect(() => {
    onPickRef.current = onPick
  })

  useEffect(() => {
    let cancelled = false
    let picker: HTMLElement | null = null

    Promise.all([import('emoji-mart'), import('@emoji-mart/data')])
      .then(([{ Picker }, { default: data }]) => {
        if (cancelled || !hostRef.current) return
        const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
        picker = new Picker({
          data,
          theme,
          autoFocus: true,
          perLine: 7,
          emojiSize: 24,
          emojiButtonSize: 36,
          maxFrequentRows: 2,
          previewPosition: 'none',
          skinTonePosition: 'search',
          onEmojiSelect: (emoji: { native?: string }) => {
            if (emoji.native) onPickRef.current(emoji.native)
          },
        }) as unknown as HTMLElement
        // The popover draws the frame, so drop the picker's own shadow and radius.
        picker.style.setProperty('height', '360px')
        picker.style.setProperty('--shadow', 'none')
        picker.style.setProperty('--border-radius', '0')
        hostRef.current.replaceChildren(picker)
      })
      .catch(() => {
        if (!cancelled && hostRef.current) hostRef.current.textContent = 'Emoji could not load. Try again.'
      })

    return () => {
      cancelled = true
      picker?.remove()
    }
  }, [])

  return (
    <div ref={hostRef} className="flex h-[360px] w-[292px] items-center justify-center text-sm text-fg-subtle">
      Loading…
    </div>
  )
}
