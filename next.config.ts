import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // Image uploads go through server actions (default limit 1 MB). Keep in step
    // with MAX_UPLOAD_BYTES in src/lib/shrink-image.ts, under Vercel's 4.5 MB cap.
    serverActions: { bodySizeLimit: '4.2mb' },
  },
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
      // Google profile photos, copied to profiles.avatar_url on Google sign-in.
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      // YouTube posters for linked videos (About gallery).
      { protocol: 'https', hostname: 'i.ytimg.com' },
    ],
  },
}

export default nextConfig
