'use client'

import { useCallback, useState, type ReactNode } from 'react'
import { ToolbarPopover } from './toolbar-popover'
import { EmojiPanel } from './emoji-panel'
import { GifPanel } from './gif-panel'
import { toSafeLink } from '@/lib/links'
import { parseVideoUrl, type VideoRef } from '@/lib/about-media'
import { fieldControlClasses } from '@/components/ui/field'
import { ChartColumn, Link2, Paperclip, Smile, SquarePlay, type LucideIcon } from 'lucide-react'

type Panel = 'link' | 'video' | 'emoji' | 'gif'

type ComposerToolbarProps = {
  /** Opens the photo and video picker (📎). */
  onAttach: () => void
  /** Inserts text at the cursor; `spaced` keeps a link apart from the words around it. */
  onInsert: (text: string, spaced?: boolean) => void
  onAddVideo: (video: VideoRef) => void
  /** Opens the video file picker. */
  onUploadVideo: () => void
  onPickGif: (giphyId: string) => void
  /** Fallback while GIPHY isn't configured. */
  onUploadGif: () => void
  /** Toggle poll builder in composer. */
  onTogglePoll: () => void
  isPollActive?: boolean
  /** No room for more attachments. */
  isMediaFull: boolean
}

const ICONS = {
  attach: Paperclip,
  link: Link2,
  video: SquarePlay,
  poll: ChartColumn,
  emoji: Smile,
} satisfies Record<string, LucideIcon>

function ToolbarButton({ label, onClick, disabled, isActive, children }: {
  label: string
  onClick?: () => void
  disabled?: boolean
  isActive?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      data-toolbar-button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-expanded={isActive}
      title={label}
      className={`grid size-9 place-items-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        isActive ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg disabled:hover:bg-transparent'
      }`}
    >
      {children}
    </button>
  )
}

function Icon({ name }: { name: keyof typeof ICONS }) {
  const Glyph = ICONS[name]
  return <Glyph size={20} aria-hidden />
}

/**
 * A small "paste a URL" form (Add link, Add video). `parse` returns null for
 * input it can't use; `footer` sits under the Add button.
 */
function UrlForm<T>({ id, label, placeholder, invalidMessage, parse, onAdd, footer }: {
  id: string
  label: string
  placeholder: string
  invalidMessage: string
  parse: (input: string) => T | null
  onAdd: (value: T) => void
  footer?: ReactNode
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      className="w-72 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        const parsed = parse(value)
        if (parsed) onAdd(parsed)
        else setError(invalidMessage)
      }}
    >
      <label htmlFor={id} className="text-sm font-semibold text-fg">
        {label}
      </label>
      <input
        id={id}
        autoFocus
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
        placeholder={placeholder}
        inputMode="url"
        className={`${fieldControlClasses} mt-2 h-9 w-full px-3 md:text-sm`}
      />
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
      <div className="mt-3 flex justify-end">
        <button
          type="submit"
          disabled={!value.trim()}
          className="h-8 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-fg transition-opacity disabled:opacity-40"
        >
          Add
        </button>
      </div>
      {footer}
    </form>
  )
}

/** Skool's composer toolbar: attach, link, video, poll, emoji, GIF — each its own button. */
export function ComposerToolbar({
  onAttach,
  onInsert,
  onAddVideo,
  onUploadVideo,
  onPickGif,
  onUploadGif,
  onTogglePoll,
  isPollActive,
  isMediaFull,
}: ComposerToolbarProps) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const close = useCallback(() => setPanel(null), [])
  const toggle = (next: Panel) => setPanel((current) => (current === next ? null : next))

  return (
    <div className="relative flex items-center">
      <ToolbarButton label="Attach a photo or video" onClick={onAttach} disabled={isMediaFull}>
        <Icon name="attach" />
      </ToolbarButton>
      <ToolbarButton label="Add link" onClick={() => toggle('link')} isActive={panel === 'link'}>
        <Icon name="link" />
      </ToolbarButton>
      <ToolbarButton label="Add video" onClick={() => toggle('video')} isActive={panel === 'video'} disabled={isMediaFull}>
        <Icon name="video" />
      </ToolbarButton>
      <ToolbarButton
        label={isPollActive ? 'Remove poll' : 'Add poll'}
        onClick={onTogglePoll}
        isActive={isPollActive}
      >
        <Icon name="poll" />
      </ToolbarButton>
      <ToolbarButton label="Add emoji" onClick={() => toggle('emoji')} isActive={panel === 'emoji'}>
        <Icon name="emoji" />
      </ToolbarButton>
      <ToolbarButton label="Add GIF" onClick={() => toggle('gif')} isActive={panel === 'gif'} disabled={isMediaFull}>
        <span className="text-[0.7rem] font-extrabold tracking-wide">GIF</span>
      </ToolbarButton>

      {panel === 'link' && (
        <ToolbarPopover label="Add link" onClose={close}>
          <UrlForm
            id="composer-link"
            label="Add link"
            placeholder="Paste a link"
            invalidMessage="Enter a web address, like example.com/page."
            parse={toSafeLink}
            onAdd={(url) => {
              onInsert(url, true)
              close()
            }}
          />
        </ToolbarPopover>
      )}
      {panel === 'video' && (
        <ToolbarPopover label="Add video" onClose={close}>
          <UrlForm
            id="composer-video"
            label="Add video"
            placeholder="YouTube, Loom, Vimeo or Wistia link"
            invalidMessage="Paste a link to a YouTube, Loom, Vimeo or Wistia video."
            parse={parseVideoUrl}
            onAdd={(video) => {
              onAddVideo(video)
              close()
            }}
            footer={
              <div className="mt-3 border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onUploadVideo()
                    close()
                  }}
                  className="h-8 w-full rounded-lg border border-border text-sm font-semibold text-fg transition-colors hover:bg-surface-2"
                >
                  Upload a video file
                </button>
                <p className="mt-1.5 text-center text-xs text-fg-subtle">MP4, MOV or WebM, up to 50 MB</p>
              </div>
            }
          />
        </ToolbarPopover>
      )}
      {panel === 'emoji' && (
        <ToolbarPopover label="Emoji" onClose={close}>
          <EmojiPanel onPick={(emoji) => onInsert(emoji)} />
        </ToolbarPopover>
      )}
      {panel === 'gif' && (
        <ToolbarPopover label="GIFs" onClose={close}>
          <GifPanel
            onPick={(id) => {
              onPickGif(id)
              close()
            }}
            onUploadFile={() => {
              onUploadGif()
              close()
            }}
          />
        </ToolbarPopover>
      )}
    </div>
  )
}
