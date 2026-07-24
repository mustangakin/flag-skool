/**
 * Client-safe member filter vocabulary. Kept out of `lib/members.ts` because
 * that module is `server-only` (it imports Prisma) — client components need
 * these constants at runtime.
 */

export type MemberFilter = 'all' | 'admins' | 'online'

/** Admin-only membership status filter. */
export type MemberStatus = 'all' | 'active' | 'canceled' | 'expired'
export const MEMBER_STATUSES: MemberStatus[] = ['all', 'active', 'canceled', 'expired']

export type MemberSort = 'recent' | 'oldest' | 'name' | 'level'
export const MEMBER_SORTS: MemberSort[] = ['recent', 'oldest', 'name', 'level']
