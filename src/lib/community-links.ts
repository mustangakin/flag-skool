import { z } from 'zod'

/**
 * Links shown in the community sidebar card ("📣 Start Here", …), stored in
 * `communities.links`. A link either points at the web (`https://…`) or at a page
 * inside the community, stored WITHOUT the slug (`/classroom/course/lesson`) so it
 * survives a custom-URL change; it's prefixed with the slug when rendered.
 */
export type CommunityLink = { label: string; url: string; emoji?: string }

export const MAX_COMMUNITY_LINKS = 6
export const COMMUNITY_LINK_LABEL_MAX = 40

/** Community sections a link may open, e.g. `/classroom/intro-course`. */
const INTERNAL_PATH = /^\/(classroom|community|calendar|members|leaderboards|about|map)(\/[A-Za-z0-9_-]+)*$/

function isWebUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

export function isInternalLink(url: string): boolean {
  return INTERNAL_PATH.test(url)
}

export const communityLinkSchema = z.object({
  emoji: z
    .string()
    .trim()
    .max(8)
    .optional()
    .transform((v) => (v ? v : undefined)),
  label: z.string().trim().min(1, 'Give each link a label').max(COMMUNITY_LINK_LABEL_MAX),
  url: z
    .string()
    .trim()
    .min(1, 'Add a web address or pick a classroom page')
    .refine((v) => isWebUrl(v) || isInternalLink(v), 'Use a full web address (https://…) or pick a classroom page'),
})

export const communityLinksSchema = z
  .array(communityLinkSchema)
  .max(MAX_COMMUNITY_LINKS, `Up to ${MAX_COMMUNITY_LINKS} links`)

/** Read `communities.links` defensively: unknown or unsafe entries are dropped. */
export function parseCommunityLinks(raw: unknown): CommunityLink[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    const parsed = communityLinkSchema.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

/** Where a link goes: internal paths get the community slug in front. */
export function communityLinkHref(slug: string, url: string): string {
  return isInternalLink(url) ? `/${slug}${url}` : url
}

/** Community-relative path for a classroom course, or one lesson in it. */
export function classroomLinkPath(courseSlug: string, lessonId?: string | null): string {
  return lessonId ? `/classroom/${courseSlug}/${lessonId}` : `/classroom/${courseSlug}`
}
