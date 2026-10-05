import { ROLE_LABELS, type CommunityRole } from '@/lib/community-roles'

/** Small Owner / Admin / Moderator chip next to a name. Renders nothing for members. */
export function RoleBadge({ role, className = '' }: { role: CommunityRole | null | undefined; className?: string }) {
  if (!role) return null
  return (
    <span
      className={`inline-flex h-5 shrink-0 items-center rounded-xs px-1.5 text-caption font-semibold ${
        role === 'owner' ? 'bg-accent-soft text-link' : 'bg-surface-2 text-fg-muted'
      } ${className}`}
    >
      {ROLE_LABELS[role]}
    </span>
  )
}
