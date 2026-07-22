import { Card } from '@/components/ui/card'

type ComingSoonProps = {
  title: string
  description?: string
}

/** Placeholder shown for community tabs not yet built out. */
export function ComingSoon({ title, description }: ComingSoonProps) {
  return (
    <Card className="p-12 text-center">
      <p className="text-lg font-semibold text-fg">{title}</p>
      <p className="mt-2 text-sm text-fg-subtle">
        {description ?? 'This section is coming soon.'}
      </p>
    </Card>
  )
}
