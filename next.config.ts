import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      // Deterministic placeholder avatars (dev/demo data only).
      { protocol: 'https', hostname: 'api.dicebear.com' },
      // Placeholder photos for post media / covers (dev/demo data only).
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'fastly.picsum.photos' },
    ],
  },
}

export default nextConfig
