import type { MetadataRoute } from 'next'
import { appUrl } from '@/lib/app-url'
import { prisma } from '@/lib/prisma'

// Rebuilt at most hourly so new public communities show up without a redeploy.
export const revalidate = 3600

/**
 * Community landing pages the owner has made public: listed on Discover, or
 * not private. Private, unlisted communities stay out even though their
 * landing page renders — the owner hasn't opted into being promoted. Pages
 * with no description are too thin to be worth submitting.
 */
async function communityRoutes(base: string): Promise<MetadataRoute.Sitemap> {
  try {
    const communities = await prisma.community.findMany({
      where: {
        OR: [{ discovery_listed: true }, { is_private: false }],
        NOT: [{ description: null }, { description: '' }],
      },
      select: { slug: true, updated_at: true },
      orderBy: { updated_at: 'desc' },
    })
    return communities.map((c) => ({
      url: `${base}/${c.slug}`,
      lastModified: c.updated_at,
      changeFrequency: 'weekly',
      priority: 0.8,
    }))
  } catch (error) {
    // A DB hiccup should shrink the sitemap, not 500 it.
    console.error('[sitemap] community query failed', error)
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appUrl()

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/about`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}/discover`, changeFrequency: 'daily', priority: 0.8 },
  ]

  return [...staticRoutes, ...(await communityRoutes(base))]
}
