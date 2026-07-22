import type { Metadata } from 'next'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Discover — Flag Skool',
}

export default function DiscoverPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <Card className="p-10">
        <h1 className="text-3xl font-bold tracking-tight text-fg">Discover communities</h1>
        <p className="mt-3 text-fg-muted">
          Browsing and creating multiple communities is coming in Phase 2. For now,
          Flag Skool is your home base.
        </p>
        <div className="mt-8">
          <Link href="/community">
            <Button size="lg">Go to Flag Skool</Button>
          </Link>
        </div>
      </Card>
    </div>
  )
}
