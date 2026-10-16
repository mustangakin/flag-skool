import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { requirePlatformAdmin } from '@/lib/guards'
import { prisma } from '@/lib/prisma'
import { BrandGlyph } from '@/components/layout/brand-mark'
import { Avatar } from '@/components/ui/avatar'
import { PlatformNav } from '@/components/platform/platform-nav'

export const metadata: Metadata = { title: 'Platform console', robots: { index: false, follow: false } }

/**
 * Flag Skool staff console. Non-staff get a 404 (not a 403) so the console's
 * existence isn't advertised. Middleware already forces sign-in on /platform.
 */
export default async function PlatformLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePlatformAdmin()
  if (!ctx.ok) notFound()

  const me = await prisma.profile.findUnique({ where: { id: ctx.value.userId }, select: { avatar_url: true } })

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-3 sm:px-6">
          <Link href="/platform" className="flex items-center gap-2.5 rounded-md">
            <BrandGlyph className="size-7" />
            <span className="font-display text-title-sm text-fg">Flag Skool</span>
            <span className="inline-flex h-6 items-center gap-1 rounded-md bg-surface-2 px-2 text-caption font-semibold text-fg-muted">
              <ShieldCheck size={13} aria-hidden />
              Staff console
            </span>
          </Link>
          <div className="flex items-center gap-2.5">
            <span className="hidden text-sm text-fg-muted sm:inline">{ctx.value.name}</span>
            <Avatar src={me?.avatar_url ?? null} name={ctx.value.name} size="sm" />
          </div>
        </div>
        <div className="mx-auto mt-1 max-w-6xl px-4 sm:px-6">
          <PlatformNav />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-10">{children}</main>
    </div>
  )
}
