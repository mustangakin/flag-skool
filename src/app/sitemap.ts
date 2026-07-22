import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3001'

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/about`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/discover`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
  ]

  return staticRoutes
}
