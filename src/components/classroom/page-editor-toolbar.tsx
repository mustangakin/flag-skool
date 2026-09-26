'use client'

type ToolbarAction =
  | 'h1' | 'h2' | 'h3' | 'h4'
  | 'bold' | 'italic' | 'strike' | 'code'
  | 'bullets' | 'numbers' | 'quote' | 'codeblock'
  | 'image' | 'link' | 'divider' | 'video'

interface PageEditorToolbarProps {
  onAction: (action: ToolbarAction) => void
  isUploadingImage: boolean
  hasVideo: boolean
}

export type { ToolbarAction }

const ICON = 'size-4'

/** Skool's page formatting toolbar: headings, inline styles, blocks, then media. */
export function PageEditorToolbar({ onAction, isUploadingImage, hasVideo }: PageEditorToolbarProps) {
  const groups: Array<Array<{ action: ToolbarAction; label: string; icon: React.ReactNode }>> = [
    [
      { action: 'h1', label: 'Heading 1', icon: <Heading n={1} /> },
      { action: 'h2', label: 'Heading 2', icon: <Heading n={2} /> },
      { action: 'h3', label: 'Heading 3', icon: <Heading n={3} /> },
      { action: 'h4', label: 'Heading 4', icon: <Heading n={4} /> },
    ],
    [
      { action: 'bold', label: 'Bold', icon: <span className="font-bold">B</span> },
      { action: 'italic', label: 'Italic', icon: <span className="font-serif italic">I</span> },
      { action: 'strike', label: 'Strikethrough', icon: <span className="line-through">S</span> },
      { action: 'code', label: 'Inline code', icon: <span className="font-mono text-[11px]">&lt;/&gt;</span> },
    ],
    [
      {
        action: 'bullets',
        label: 'Bulleted list',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={ICON} aria-hidden>
            <path d="M9 6h11M9 12h11M9 18h11" />
            <circle cx="4.5" cy="6" r="1" fill="currentColor" />
            <circle cx="4.5" cy="12" r="1" fill="currentColor" />
            <circle cx="4.5" cy="18" r="1" fill="currentColor" />
          </svg>
        ),
      },
      {
        action: 'numbers',
        label: 'Numbered list',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={ICON} aria-hidden>
            <path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 15h2l-2 3h2" />
          </svg>
        ),
      },
      { action: 'quote', label: 'Quote', icon: <span className="font-serif text-base leading-none">&ldquo;</span> },
      {
        action: 'codeblock',
        label: 'Code block',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={ICON} aria-hidden>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="m7 10 3 2-3 2M12 15h4" />
          </svg>
        ),
      },
    ],
    [
      {
        action: 'image',
        label: isUploadingImage ? 'Uploading image…' : 'Image',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={ICON} aria-hidden>
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <path d="m21 15-5-5L5 21" />
          </svg>
        ),
      },
      {
        action: 'link',
        label: 'Link',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={ICON} aria-hidden>
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        ),
      },
      {
        action: 'divider',
        label: 'Divider',
        icon: (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={ICON} aria-hidden>
            <path d="M4 12h16" />
          </svg>
        ),
      },
      {
        action: 'video',
        label: hasVideo ? 'Replace video' : 'Video',
        icon: (
          <svg viewBox="0 0 24 24" fill="currentColor" className={ICON} aria-hidden>
            <path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.26 5 12 5 12 5s-6.26 0-7.82.42A2.5 2.5 0 0 0 2.42 7.19C2 8.75 2 12 2 12s0 3.25.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.74 19 12 19 12 19s6.26 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81zM10 15V9l5.2 3-5.2 3z" />
          </svg>
        ),
      },
    ],
  ]

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className="sticky top-0 z-20 -mx-5 -mt-5 mb-5 flex flex-wrap items-center gap-0.5 rounded-t-card border-b border-border bg-surface-2 px-3 py-2 text-fg-muted"
    >
      {groups.map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5">
          {gi > 0 && <span className="mx-1.5 h-5 w-px bg-border-strong" aria-hidden />}
          {group.map((item) => (
            <button
              key={item.action}
              type="button"
              // Keep the caret in the page body while formatting.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onAction(item.action)}
              disabled={item.action === 'image' && isUploadingImage}
              title={item.label}
              aria-label={item.label}
              className={`grid size-8 place-items-center rounded-md text-sm transition-colors hover:bg-surface-3 hover:text-fg disabled:opacity-50 ${
                item.action === 'video' && hasVideo ? 'text-accent' : ''
              }`}
            >
              {item.icon}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

function Heading({ n }: { n: number }) {
  return (
    <span className="font-semibold">
      H<sub className="text-[9px]">{n}</sub>
    </span>
  )
}
