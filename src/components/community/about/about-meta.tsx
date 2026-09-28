import type { ReactNode } from 'react'
import { Globe, Lock, Tag, Users } from 'lucide-react'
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

const iconClass = 'text-fg-muted'

function Item({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-sm text-fg">
      {icon}
      <span>{children}</span>
    </li>
  )
}

/** The Public/Private · members · price · owner row under the gallery. */
export function AboutMeta({ isPrivate, memberCount, priceLabel, owner }: AboutMetaProps) {
  return (
    <ul className="flex flex-wrap items-center gap-x-7 gap-y-3">
      <Item icon={isPrivate ? <Lock aria-hidden className={iconClass} /> : <Globe aria-hidden className={iconClass} />}>
        {isPrivate ? 'Private' : 'Public'}
      </Item>
      <Item icon={<Users aria-hidden className={iconClass} />}>
        <span className="tabular-nums">{compactCount(memberCount)}</span> {memberCount === 1 ? 'member' : 'members'}
      </Item>
      <Item icon={<Tag aria-hidden className={iconClass} />}>
        <span className="tabular-nums">{priceLabel}</span>
      </Item>
      {owner && (
        <Item icon={<Avatar src={owner.avatarUrl} name={owner.name} size="xs" />}>By {owner.name}</Item>
      )}
    </ul>
  )
}
