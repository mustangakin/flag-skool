import type { ReactNode } from 'react'
import { Avatar } from '@/components/ui/avatar'

type AboutMetaProps = {
  isPrivate: boolean
  memberCount: number
  priceLabel: string
  owner: { name: string; avatarUrl: string | null } | null
}

/** Compact member counts: 334700 → "334.7k", matching Skool's About row. */
export function compactCount(n: number): string {
  if (n < 1000) return n.toLocaleString()
  if (n < 1_000_000) return `${Number((n / 1000).toFixed(1))}k`
  return `${Number((n / 1_000_000).toFixed(1))}m`
}

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: 'size-5 text-fg-muted',
  'aria-hidden': true,
}

function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm font-medium text-fg">
      {icon}
      <span>{children}</span>
    </li>
  )
}

/** The Public/Private · members · price · owner row under the gallery. */
export function AboutMeta({ isPrivate, memberCount, priceLabel, owner }: AboutMetaProps) {
  return (
    <ul className="flex flex-wrap items-center gap-x-7 gap-y-3">
      <Item
        icon={
          isPrivate ? (
            <svg {...iconProps}>
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          ) : (
            <svg {...iconProps}>
              <circle cx="12" cy="12" r="9" />
              <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </svg>
          )
        }
      >
        {isPrivate ? 'Private' : 'Public'}
      </Item>
      <Item
        icon={
          <svg {...iconProps}>
            <circle cx="9" cy="8" r="3.5" />
            <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" />
          </svg>
        }
      >
        {compactCount(memberCount)} {memberCount === 1 ? 'member' : 'members'}
      </Item>
      <Item
        icon={
          <svg {...iconProps}>
            <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
            <circle cx="8" cy="8" r="1.5" />
          </svg>
        }
      >
        {priceLabel}
      </Item>
      {owner && (
        <Item icon={<Avatar src={owner.avatarUrl} name={owner.name} size="xs" />}>By {owner.name}</Item>
      )}
    </ul>
  )
}
