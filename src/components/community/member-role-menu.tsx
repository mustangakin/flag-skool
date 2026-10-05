'use client'

import { useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Ellipsis, ShieldCheck, ShieldHalf, UserMinus } from 'lucide-react'
import { Dropdown, DropdownItem } from '@/components/ui/dropdown'
import { NoticeDialog } from '@/components/ui/confirm-dialog'
import { setMemberRole } from '@/actions/admin/roles'
import { assignableRolesFor, type AssignableRole, type CommunityRole } from '@/lib/community-roles'

type MemberRoleMenuProps = {
  member: { id: string; name: string; role: CommunityRole | null }
  actor: { id: string; role: CommunityRole | null }
  /** Called after a successful change (the page is refreshed either way). */
  onChanged?: () => void
}

const OPTION: Record<AssignableRole, { label: string; icon: typeof ShieldCheck }> = {
  admin: { label: 'Make admin', icon: ShieldCheck },
  moderator: { label: 'Make moderator', icon: ShieldHalf },
  member: { label: 'Remove role', icon: UserMinus },
}

/** "..." menu for changing a member's staff role. Renders nothing when the viewer can't change it. */
export function MemberRoleMenu({ member, actor, onChanged }: MemberRoleMenuProps) {
  const [isPending, startTransition] = useTransition()
  const [notice, setNotice] = useState<string | null>(null)
  const router = useRouter()

  const options = assignableRolesFor({
    actorId: actor.id,
    actorRole: actor.role,
    targetId: member.id,
    targetRole: member.role,
  })
  if (options.length === 0) return null

  function change(role: AssignableRole) {
    startTransition(async () => {
      const result = await setMemberRole({ userId: member.id, role })
      if (!result.success) {
        setNotice(result.error)
        return
      }
      onChanged?.()
      router.refresh()
    })
  }

  return (
    <>
      <Dropdown
        align="right"
        label={`Change ${member.name}’s role`}
        trigger={
          <span
            aria-busy={isPending || undefined}
            className={`grid size-9 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg ${
              isPending ? 'opacity-50' : ''
            }`}
          >
            <Ellipsis size={18} aria-hidden />
          </span>
        }
      >
        {options.map((role) => {
          const { label, icon: Icon } = OPTION[role]
          return (
            <DropdownItem key={role} onSelect={() => change(role)} danger={role === 'member'}>
              <Icon size={16} aria-hidden />
              {label}
            </DropdownItem>
          )
        })}
      </Dropdown>
      <NoticeDialog message={notice} onClose={() => setNotice(null)} />
    </>
  )
}
