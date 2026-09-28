import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { Tag } from '../settings-ui'

/** Final state for Skool tabs that need the multi-community monetization layer. */
export function ComingSoonTab({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-title-md text-fg">{title}</h2>
      <EmptyState
        className="mt-6 rounded-card border border-dashed border-border"
        icon={Construction}
        title="Coming soon"
        description={description}
        action={<Tag>In progress</Tag>}
      />
    </div>
  )
}
