import Link from 'next/link'
import { buttonClasses } from '@/components/ui/button-classes'

/**
 * Shown to a community's admins during the free trial when no card is on file,
 * nudging them to set up billing before the trial ends.
 */
export function TrialBanner({ slug, daysLeft }: { slug: string; daysLeft: number }) {
  return (
    <div className="border-b border-border bg-accent-soft">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
        <p className="text-sm text-fg">
          <span className="font-semibold tabular-nums">
            {daysLeft > 0 ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} left` : 'Trial ended'}
          </span>{' '}
          on your free trial. Add a payment method to keep your community running.
        </p>
        <Link
          href={`/${slug}/community?settings=billing`}
          className={`shrink-0 ${buttonClasses({ variant: 'primary', size: 'sm' })}`}
        >
          Add payment method
        </Link>
      </div>
    </div>
  )
}
