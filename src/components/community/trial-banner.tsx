import Link from 'next/link'

/**
 * Shown to a community's admins during the free trial when no card is on file,
 * nudging them to set up billing before the trial ends.
 */
export function TrialBanner({ slug, daysLeft }: { slug: string; daysLeft: number }) {
  return (
    <div className="border-b border-accent/30 bg-accent/10">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <p className="text-sm text-fg">
          <span className="font-semibold">
            {daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'Trial ended'}
          </span>{' '}
          on your free trial. Add a payment method to keep your community running.
        </p>
        <Link
          href={`/${slug}/community?settings=billing`}
          className="shrink-0 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-bold text-accent-fg transition-colors hover:bg-accent-hover"
        >
          Add payment method
        </Link>
      </div>
    </div>
  )
}
