import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    // Demo avatars from dicebear are SVG; allow them (sandboxed via CSP below).
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      // Deterministic placeholder avatars (dev/demo data only).
      { protocol: 'https', hostname: 'api.dicebear.com' },
      // Placeholder photos for post media / covers (dev/demo data only).
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'fastly.picsum.photos' },
      // Supabase storage (community assets, course thumbnails, avatars).
      { protocol: 'https', hostname: '*.supabase.co' },
      // YouTube posters for linked videos (About gallery).
      { protocol: 'https', hostname: 'i.ytimg.com' },
    ],
  },
}

export default nextConfig
