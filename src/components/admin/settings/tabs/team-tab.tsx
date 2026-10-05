'use client'

import { useCallback, useEffect, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import {
  listTeam,
  searchRoleCandidates,
  transferOwnership,
  type RoleCandidate,
  type TeamMember,
} from '@/actions/admin/roles'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { RoleBadge } from '@/components/community/role-badge'
import { MemberRoleMenu } from '@/components/community/member-role-menu'
import { can, type CommunityRole } from '@/lib/community-roles'
import { SettingGroup } from '../settings-ui'
import type { CommunitySettings } from '../types'

const SEARCH_DEBOUNCE_MS = 250

type Person = { id: string; name: string; handle: string | null; avatarUrl: string | null; role: CommunityRole | null }

function PersonRow({ person, isYou, action }: { person: Person; isYou: boolean; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar src={person.avatarUrl} name={person.name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          <span className="truncate">{person.name}</span>
          {isYou && <span className="text-caption font-normal text-fg-subtle">(you)</span>}
          <RoleBadge role={person.role} />
        </p>
        {person.handle && <p className="truncate text-caption text-fg-subtle">@{person.handle}</p>}
      </div>
      {action}
    </li>
  )
}

/** Debounced search over active members. */
function useMemberSearch() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<RoleCandidate[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback((q: string) => {
    searchRoleCandidates(q).then((res) => {
      if (res.success) {
        setResults(res.value)
        setError(null)
      } else {
        setError(res.error)
      }
    })
  }, [])

  useEffect(() => {
    if (!query.trim()) return
    const id = setTimeout(() => run(query), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [query, run])

  const visible = query.trim() ? results : null
  return { query, setQuery, results: visible, error, refresh: () => query.trim() && run(query) }
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="block">
      <span className={`${fieldLabelClasses} mb-1.5 block`}>{label}</span>
      <span className="relative block">
        <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search members by name or @handle"
          className={`${fieldControlClasses} h-11 w-full pl-9 pr-3 md:text-sm`}
        />
      </span>
    </label>
  )
}

export function TeamTab({ community, role }: { community: CommunitySettings; role: CommunityRole }) {
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const actor = { id: community.viewerId, role }
  const isOwner = can(role, 'transferOwnership')

  const loadTeam = useCallback(() => {
    listTeam().then((res) => {
      if (res.success) setTeam(res.value)
      else setLoadError(res.error)
    })
  }, [])

  useEffect(() => {
    loadTeam()
  }, [loadTeam])

  const add = useMemberSearch()

  function afterChange() {
    loadTeam()
    add.refresh()
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-title-md text-fg">Team</h2>
        <p className="mt-1 text-sm text-fg-muted">
          Admins run the community: settings, classroom, events and members. Moderators keep conversations
          healthy by pinning and removing posts and comments. Only the owner manages payouts, pricing and billing.
        </p>
      </div>

      <SettingGroup label="Owner, admins and moderators">
        {loadError ? (
          <p role="alert" className="px-4 py-3 text-sm text-danger">{loadError}</p>
        ) : team === null ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {team.map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                isYou={person.id === actor.id}
                action={<MemberRoleMenu member={person} actor={actor} onChanged={afterChange} />}
              />
            ))}
          </ul>
        )}
      </SettingGroup>

      <section className="space-y-3">
        <SearchBox value={add.query} onChange={add.setQuery} label="Add an admin or moderator" />
        {add.error && <p role="alert" className="text-sm text-danger">{add.error}</p>}
        {add.results && (
          <div className="rounded-card border border-border">
            {add.results.length === 0 ? (
              <p className="px-4 py-3 text-sm text-fg-muted">No active members match that search.</p>
            ) : (
              <ul className="divide-y divide-border">
                {add.results.map((person) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    isYou={person.id === actor.id}
                    action={<MemberRoleMenu member={person} actor={actor} onChanged={afterChange} />}
                  />
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {isOwner && <TransferOwnership communityName={community.name} viewerId={actor.id} />}
    </div>
  )
}

function TransferOwnership({ communityName, viewerId }: { communityName: string; viewerId: string }) {
  const search = useMemberSearch()
  const [target, setTarget] = useState<RoleCandidate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function confirm(typed: string) {
    if (!target) return
    setError(null)
    startTransition(async () => {
      const res = await transferOwnership({ userId: target.id, confirmName: typed })
      if (!res.success) {
        setError(res.error)
        return
      }
      setTarget(null)
      router.refresh()
    })
  }

  return (
    <section className="space-y-3 rounded-card border border-danger/40 p-4">
      <div>
        <h3 className="text-sm font-semibold text-fg">Transfer ownership</h3>
        <p className="mt-0.5 text-sm text-fg-muted">
          Hand this community to another member. They take over payouts, pricing and billing, and you stay on as an
          admin.
        </p>
      </div>
      <SearchBox value={search.query} onChange={search.setQuery} label="New owner" />
      {search.results && search.results.length > 0 && (
        <ul className="divide-y divide-border rounded-card border border-border">
          {search.results
            .filter((person) => person.id !== viewerId)
            .map((person) => (
              <PersonRow
                key={person.id}
                person={person}
                isYou={false}
                action={
                  <Button size="sm" variant="secondary" onClick={() => setTarget(person)}>
                    Transfer
                  </Button>
                }
              />
            ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        onClose={() => {
          setTarget(null)
          setError(null)
        }}
        onConfirm={confirm}
        title={`Make ${target?.name ?? 'this member'} the owner?`}
        description="You’ll lose access to payouts, pricing and billing. Only the new owner can give ownership back."
        confirmLabel="Transfer ownership"
        requireText={communityName.trim()}
        isPending={isPending}
        error={error}
      />
    </section>
  )
}
