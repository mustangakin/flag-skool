import Image from 'next/image'

type CommunityIconProps = {
  name: string
  iconPath: string | null
  /** Pixel size of the square. */
  size?: number
  className?: string
}

/**
 * A community's square icon, or a neutral monogram when it has none. Neutral on
 * purpose: many communities in the rail must not turn it into a wall of brand red.
 */
export function CommunityIcon({ name, iconPath, size = 32, className = '' }: CommunityIconProps) {
  const radius = size >= 40 ? 'rounded-card' : 'rounded-lg'
  if (iconPath) {
    return (
      <span className={`relative block shrink-0 overflow-hidden ${radius} ${className}`} style={{ width: size, height: size }}>
        <Image src={iconPath} alt="" fill className="object-cover" sizes={`${size}px`} />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center bg-surface-3 font-display text-fg ${radius} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
