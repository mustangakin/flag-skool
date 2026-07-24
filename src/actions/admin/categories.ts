'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireCommunityAdmin } from '@/lib/guards'
import { categorySchema } from '@/lib/validations/community'

export type AdminCategory = {
  id: string
  name: string
  slug: string
  emoji: string | null
  sortOrder: number
  adminOnlyPosting: boolean
  postCount: number
}

type Result<T = undefined> =
  | (T extends undefined ? { success: true } : { success: true; value: T })
  | { success: false; error: string }

/** Slugify a category name and disambiguate against existing slugs in the community. */
function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

/** All categories for the current community, ordered, with post counts. Admin-guarded. */
export async function listCategories(): Promise<Result<AdminCategory[]>> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const rows = await prisma.postCategory.findMany({
    where: { community_id: ctx.value.community.id },
    orderBy: { sort_order: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      emoji: true,
      sort_order: true,
      admin_only_posting: true,
      _count: { select: { posts: true } },
    },
  })

  return {
    success: true,
    value: rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      emoji: r.emoji,
      sortOrder: r.sort_order,
      adminOnlyPosting: r.admin_only_posting,
      postCount: r._count.posts,
    })),
  }
}

type CategoryInput = { name: string; emoji?: string | null; adminOnly?: boolean }

export async function createCategory(input: CategoryInput): Promise<Result<AdminCategory>> {
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid category.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const communityId = ctx.value.community.id

  const base = toSlug(parsed.data.name)
  if (!base) return { success: false, error: 'Enter a valid category name.' }

  // Disambiguate slug within the community.
  const existing = await prisma.postCategory.findMany({
    where: { community_id: communityId, slug: { startsWith: base } },
    select: { slug: true },
  })
  const taken = new Set(existing.map((e) => e.slug))
  let slug = base
  let n = 2
  while (taken.has(slug)) slug = `${base}-${n++}`

  const max = await prisma.postCategory.aggregate({
    where: { community_id: communityId },
    _max: { sort_order: true },
  })

  const created = await prisma.postCategory.create({
    data: {
      community_id: communityId,
      name: parsed.data.name,
      slug,
      emoji: parsed.data.emoji ?? null,
      admin_only_posting: parsed.data.adminOnly ?? false,
      sort_order: (max._max.sort_order ?? -1) + 1,
    },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return {
    success: true,
    value: {
      id: created.id,
      name: created.name,
      slug: created.slug,
      emoji: created.emoji,
      sortOrder: created.sort_order,
      adminOnlyPosting: created.admin_only_posting,
      postCount: 0,
    },
  }
}

export async function updateCategory(
  id: string,
  input: CategoryInput,
): Promise<Result> {
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid category.' }
  }

  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  // Ownership check: category must belong to this community.
  const cat = await prisma.postCategory.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true },
  })
  if (!cat) return { success: false, error: 'Category not found.' }

  await prisma.postCategory.update({
    where: { id },
    data: {
      name: parsed.data.name,
      emoji: parsed.data.emoji ?? null,
      admin_only_posting: parsed.data.adminOnly ?? false,
    },
  })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}

export async function deleteCategory(id: string): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }

  const cat = await prisma.postCategory.findFirst({
    where: { id, community_id: ctx.value.community.id },
    select: { id: true },
  })
  if (!cat) return { success: false, error: 'Category not found.' }

  // Posts keep existing; their category_id is set null (schema onDelete: SetNull).
  await prisma.postCategory.delete({ where: { id } })

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}

/** Persist a new ordering. `orderedIds` is the full list of this community's category ids. */
export async function reorderCategories(orderedIds: string[]): Promise<Result> {
  const ctx = await requireCommunityAdmin()
  if (!ctx.ok) return { success: false, error: ctx.error }
  const communityId = ctx.value.community.id

  const owned = await prisma.postCategory.findMany({
    where: { community_id: communityId },
    select: { id: true },
  })
  const ownedIds = new Set(owned.map((c) => c.id))
  if (orderedIds.some((id) => !ownedIds.has(id)) || orderedIds.length !== owned.length) {
    return { success: false, error: 'Invalid category order.' }
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.postCategory.update({ where: { id }, data: { sort_order: index } }),
    ),
  )

  revalidatePath('/[communitySlug]/community', 'page')
  return { success: true }
}
