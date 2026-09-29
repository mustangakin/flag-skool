type PlaceholderCoverProps = {
  /** The course / community / event name, set in the display face. */
  title: string
  /** Hide the title when the card already prints it right below. */
  showTitle?: boolean
  className?: string
}

/**
 * The single designed "no image yet" tile, used wherever a cover or thumbnail
 * is missing. Warm neutral ground, the first letter as a large monogram, and a
 * hairline brand rule: no gradients, no emoji.
 */
export function PlaceholderCover({ title, showTitle = false, className = '' }: PlaceholderCoverProps) {
  const initial = title.trim().charAt(0).toUpperCase() || 'F'
  return (
    <div
      aria-hidden
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-surface-2 p-4 ${className}`.trim()}
    >
      <span className="h-0.5 w-8 rounded-full bg-accent" />
      <span className="absolute -bottom-6 -right-2 select-none font-display text-[7rem] leading-none text-fg/[0.06]">
        {initial}
      </span>
      {showTitle && (
        <span className="relative line-clamp-2 max-w-[85%] font-display text-title-sm text-fg">{title}</span>
      )}
    </div>
  )
}
