import type { MetadataRoute } from 'next'
import { appUrl } from '@/lib/app-url'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl()

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: base, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/about`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/discover`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
  ]

  return staticRoutes
}
