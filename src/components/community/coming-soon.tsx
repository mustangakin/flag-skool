import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

type ComingSoonProps = {
  title: string
  description?: string
}

/** Placeholder for a section that isn't built yet: page title, then a quiet empty state. */
export function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} />
      <div className="rounded-card border border-dashed border-border">
        <EmptyState
          icon={Construction}
          title="Coming soon"
          description={description ?? 'This section is on the way.'}
        />
      </div>
    </div>
  )
}
