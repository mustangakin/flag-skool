import { z } from 'zod'
import { ASSIGNABLE_ROLES } from '@/lib/community-roles'

export const setMemberRoleSchema = z.object({
  userId: z.string().uuid('Invalid member.'),
  role: z.enum(ASSIGNABLE_ROLES as [string, ...string[]]).transform((r) => r as (typeof ASSIGNABLE_ROLES)[number]),
})

export const transferOwnershipSchema = z.object({
  userId: z.string().uuid('Invalid member.'),
  /** The community name, typed by the owner to confirm. */
  confirmName: z.string().trim().min(1, 'Type the community name to confirm.'),
})

export const memberSearchSchema = z.object({
  query: z.string().trim().max(60),
})

export type SetMemberRoleInput = z.input<typeof setMemberRoleSchema>
export type TransferOwnershipInput = z.input<typeof transferOwnershipSchema>
