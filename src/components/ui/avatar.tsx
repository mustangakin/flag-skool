import Image from 'next/image'

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

type AvatarProps = {
  src?: string | null
  name?: string | null
  size?: AvatarSize
  level?: number | null
  className?: string
}

const sizePx: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 96,
}

const textSize: Record<AvatarSize, string> = {
  xs: 'text-[10px]',
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-lg',
  xl: 'text-3xl',
}

function initials(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase() || '?'
}

/** Round avatar with image-or-initials fallback and an optional level badge. */
export function Avatar({ src, name, size = 'md', level, className = '' }: AvatarProps) {
  const px = sizePx[size]

  return (
    <span
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ width: px, height: px }}
    >
      {src ? (
        <Image
          src={src}
          alt={name ?? 'Avatar'}
          width={px}
          height={px}
          className="rounded-full object-cover"
        />
      ) : (
        <span
          aria-hidden
          className={`flex h-full w-full items-center justify-center rounded-full bg-surface-3 font-semibold text-fg-muted ${textSize[size]}`}
        >
          {initials(name)}
        </span>
      )}
      {level != null && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex h-[1.4em] min-w-[1.4em] items-center justify-center rounded-full bg-fg px-1 text-[0.625rem] font-semibold leading-none text-bg tabular-nums ring-2 ring-surface"
          aria-label={`Level ${level}`}
        >
          {level}
        </span>
      )}
    </span>
  )
}
