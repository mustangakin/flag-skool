import 'server-only'
import { prisma } from '@/lib/prisma'
import { slugify } from '@/lib/utils'

type EnsureProfileResult = { ok: true } | { ok: false; error: string }

/**
 * A URL-safe, unique `@handle` derived from a display name. Handles are the
 * public profile identifier (`/u/[handle]`), so every profile needs one —
 * without it the member has no reachable profile page and their name can't link.
 */
export async function resolveUniqueHandle(fullName?: string | null): Promise<string> {
  const base = (slugify(fullName ?? '') || 'member').slice(0, 30).replace(/^-+|-+$/g, '') || 'member'
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`
    const taken = await prisma.profile.findUnique({ where: { handle: candidate }, select: { id: true } })
    if (!taken) return candidate
  }
  return `${base}-${Date.now().toString(36)}`
}

/**
 * Idempotently ensure a `profiles` row exists for an authenticated user, always
 * with a handle. Writes through Prisma (auto-fills created_at/updated_at, bypasses
 * RLS via the pooler role). Used at signup, at login (self-heal), and before a
 * membership insert that FKs to `profiles.id`.
 *
 * `full_name` is only written when provided. A handle is generated on create, and
 * backfilled on an existing row that is still missing one.
 */
export async function ensureProfile(
  userId: string,
  fullName?: string | null,
): Promise<EnsureProfileResult> {
  try {
    const existing = await prisma.profile.findUnique({
      where: { id: userId },
      select: { id: true, handle: true },
    })

    if (!existing) {
      await prisma.profile.create({
        data: {
          id: userId,
          full_name: fullName ?? null,
          role: 'student',
          handle: await resolveUniqueHandle(fullName),
        },
      })
      return { ok: true }
    }

    const data: { full_name?: string; handle?: string } = {}
    if (fullName) data.full_name = fullName
    if (!existing.handle) data.handle = await resolveUniqueHandle(fullName)
    if (Object.keys(data).length > 0) {
      await prisma.profile.update({ where: { id: userId }, data })
    }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
