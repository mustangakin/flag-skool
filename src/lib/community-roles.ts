/**
 * Per-community staff roles and what each may do. Pure (no Prisma import) so
 * client components and tests can use it. The string values match the Prisma
 * `CommunityRole` enum.
 *
 *   owner     — everything, incl. money (payouts, pricing, billing, affiliates)
 *               and ownership. Exactly one per community (`Community.owner_id`).
 *   admin     — runs the community; appoints admins/moderators; no money.
 *   moderator — moderates posts and comments only.
 *   (member)  — no role row.
 */

export type CommunityRole = 'owner' | 'admin' | 'moderator'

/** A role that can be assigned through the UI. `member` removes the role. */
export type AssignableRole = 'admin' | 'moderator' | 'member'

export const COMMUNITY_ROLES: readonly CommunityRole[] = ['owner', 'admin', 'moderator']
export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['admin', 'moderator', 'member']

export const ROLE_LABELS: Record<CommunityRole | 'member', string> = {
  owner: 'Owner',
  admin: 'Admin',
  moderator: 'Moderator',
  member: 'Member',
}

const ROLE_RANK: Record<CommunityRole, number> = { moderator: 1, admin: 2, owner: 3 }

export function isCommunityRole(value: unknown): value is CommunityRole {
  return typeof value === 'string' && (COMMUNITY_ROLES as readonly string[]).includes(value)
}

/** True when `role` is at least `min` (owner ⊇ admin ⊇ moderator). */
export function hasRole(role: CommunityRole | null | undefined, min: CommunityRole): boolean {
  if (!role) return false
  return ROLE_RANK[role] >= ROLE_RANK[min]
}

export type CommunityPermission =
  | 'moderate' // delete/pin others' posts and comments
  | 'manage' // settings, classroom, events, members export, appoint staff
  | 'manageMoney' // payouts, pricing, billing, affiliates
  | 'manageAdmins' // demote or remove an admin
  | 'transferOwnership'

const PERMISSION_MIN: Record<CommunityPermission, CommunityRole> = {
  moderate: 'moderator',
  manage: 'admin',
  manageMoney: 'owner',
  manageAdmins: 'owner',
  transferOwnership: 'owner',
}

export function can(role: CommunityRole | null | undefined, permission: CommunityPermission): boolean {
  return hasRole(role, PERMISSION_MIN[permission])
}

export type RoleChange = {
  actorId: string
  actorRole: CommunityRole | null
  targetId: string
  /** The target's current role; null = plain member. */
  targetRole: CommunityRole | null
  nextRole: AssignableRole
}

export type RoleCheck = { ok: true } | { ok: false; error: string }

/**
 * Whether `actor` may move `target` from `targetRole` to `nextRole`.
 * Invariants: nobody changes their own role; the owner is only replaced via
 * transfer; only the owner can demote or remove an admin; admins+ appoint.
 */
export function canAssignRole(change: RoleChange): RoleCheck {
  const { actorId, actorRole, targetId, targetRole, nextRole } = change
  const current = targetRole ?? 'member'

  if (!can(actorRole, 'manage')) return { ok: false, error: 'Only owners and admins can change roles.' }
  if (actorId === targetId) return { ok: false, error: 'You can’t change your own role.' }
  if (targetRole === 'owner') {
    return { ok: false, error: 'The owner’s role can only change by transferring ownership.' }
  }
  if (current === nextRole) return { ok: false, error: `They’re already ${articled(nextRole)}.` }
  if (targetRole === 'admin' && !can(actorRole, 'manageAdmins')) {
    return { ok: false, error: 'Only the owner can change an admin’s role.' }
  }
  return { ok: true }
}

/** The role changes `actor` may make to `target` (for menus). */
export function assignableRolesFor(change: Omit<RoleChange, 'nextRole'>): AssignableRole[] {
  return ASSIGNABLE_ROLES.filter((nextRole) => canAssignRole({ ...change, nextRole }).ok)
}

function articled(role: AssignableRole): string {
  return role === 'admin' ? 'an admin' : role === 'moderator' ? 'a moderator' : 'a member'
}
