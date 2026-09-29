import { Skeleton } from '@/components/ui/skeleton'

type PageSkeletonProps = {
  /** feed: composer + post rows beside a rail. grid: course cards. list: one bordered list. player: outline + video. */
  variant: 'feed' | 'grid' | 'list' | 'player'
  label: string
}

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-start gap-3 px-4 py-4">
      <Skeleton className="size-10 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3.5 w-full max-w-md" />
      </div>
    </div>
  )
}

/** Route-level loading state: same outline as the page it stands in for, so nothing jumps. */
export function PageSkeleton({ variant, label }: PageSkeletonProps) {
  if (variant === 'player') {
    return (
      <div role="status" aria-label={label} className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="hidden space-y-3 lg:block">
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-1 w-full" />
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
        <div className="space-y-4">
          <Skeleton className="aspect-video w-full rounded-card" />
          <Skeleton className="h-7 w-2/3" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
      </div>
    )
  }

  if (variant === 'grid') {
    return (
      <div role="status" aria-label={label} className="space-y-6">
        <HeaderSkeleton />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="overflow-hidden rounded-card border border-border bg-surface">
              <Skeleton className="aspect-video w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="mt-4 h-1 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const rows = (
    <div className="divide-y divide-border rounded-card border border-border bg-surface">
      {Array.from({ length: 5 }, (_, i) => (
        <RowSkeleton key={i} />
      ))}
    </div>
  )

  if (variant === 'feed') {
    return (
      <div role="status" aria-label={label} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5">
          <Skeleton className="h-14 w-full rounded-card" />
          <div className="flex gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-pill" />
            ))}
          </div>
          {rows}
        </div>
        <Skeleton className="hidden h-96 rounded-card lg:block" />
      </div>
    )
  }

  return (
    <div role="status" aria-label={label} className="space-y-6">
      <HeaderSkeleton />
      {rows}
    </div>
  )
}
