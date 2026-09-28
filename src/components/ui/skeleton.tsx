type SkeletonProps = {
  className?: string
}

/** Low-contrast placeholder block. Size it to match the final layout exactly. */
export function Skeleton({ className = '' }: SkeletonProps) {
  return <div aria-hidden className={`animate-pulse rounded-md bg-surface-2 ${className}`.trim()} />
}
