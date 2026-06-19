import type { ReactNode } from 'react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  robots: { index: false },
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel */}
      <aside
        className="hidden lg:flex flex-col justify-between bg-stone-950 p-12 relative overflow-hidden"
        aria-hidden="true"
      >
        {/* Subtle texture / depth */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_oklch(30%_0.08_60/0.2),_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_oklch(25%_0.05_160/0.15),_transparent_60%)]" />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-2">
            <span className="size-7 rounded-md bg-amber-400" />
            <span className="text-lg font-bold tracking-tight text-white">Flag School</span>
          </span>
        </div>

        <div className="relative z-10 space-y-4">
          <blockquote className="space-y-3">
            <p className="text-4xl font-bold leading-tight tracking-tight text-white">
              Learn from creators<br />
              <span className="text-amber-400">who move.</span>
            </p>
            <p className="text-stone-400 text-lg leading-relaxed max-w-sm">
              Courses built by practitioners, for builders. No fluff — just what works.
            </p>
          </blockquote>
        </div>

        <div className="relative z-10">
          <p className="text-xs text-stone-600 tracking-wide uppercase">
            Powered by Flagwares
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-stone-900 px-6 py-12 lg:px-12">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden mb-10 flex items-center gap-2">
            <span className="size-6 rounded-md bg-amber-400" />
            <span className="text-base font-bold tracking-tight text-white">Flag School</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
