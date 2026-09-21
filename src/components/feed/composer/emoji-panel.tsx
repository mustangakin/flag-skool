'use client'

import { EmojiPicker } from 'frimousse'

/** Searchable emoji grid; the emoji data loads from jsDelivr on first open. */
export function EmojiPanel({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <EmojiPicker.Root onEmojiSelect={({ emoji }) => onPick(emoji)} columns={8} className="flex h-80 flex-col">
      <EmojiPicker.Search
        autoFocus
        placeholder="Search emoji"
        className="m-2 h-9 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
      />
      <EmojiPicker.Viewport className="relative flex-1 outline-none">
        <EmojiPicker.Loading className="absolute inset-0 grid place-items-center text-sm text-fg-subtle">
          Loading…
        </EmojiPicker.Loading>
        <EmojiPicker.Empty className="absolute inset-0 grid place-items-center text-sm text-fg-subtle">
          No emoji found.
        </EmojiPicker.Empty>
        <EmojiPicker.List
          className="select-none pb-2"
          components={{
            CategoryHeader: ({ category, ...props }) => (
              <div {...props} className="bg-surface px-3 pb-1 pt-2 text-xs font-semibold text-fg-subtle">
                {category.label}
              </div>
            ),
            Row: ({ children, ...props }) => (
              <div {...props} className="scroll-my-1 px-2">
                {children}
              </div>
            ),
            Emoji: ({ emoji, ...props }) => (
              <button
                {...props}
                className="grid size-9 place-items-center rounded-md text-xl data-[active]:bg-surface-2"
              >
                {emoji.emoji}
              </button>
            ),
          }}
        />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  )
}
