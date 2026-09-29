import Link from 'next/link'
import type { ProfileCommunity } from '@/lib/profile-detail'
import { Card } from '@/components/ui/card'
import { CommunityIcon } from '@/components/community/community-icon'

/**
 * The groups this member belongs to. When you're looking at someone else, the
 * ones you share come first and are labelled — that's the whole point of the card.
 * The visibility rules are applied upstream in `selectVisibleCommunities`.
 */
export function ProfileCommunities({
  communities,
  inCommonCount,
  isSelf,
}: {
  communities: ProfileCommunity[]
  inCommonCount: number
  isSelf: boolean
}) {
  const heading = isSelf
    ? 'Your groups'
    : inCommonCount > 0
      ? `${inCommonCount} group${inCommonCount === 1 ? '' : 's'} in common`
      : 'Groups'

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-title-sm font-semibold text-fg">{heading}</h2>
        {communities.length > 0 && (
          <span className="text-caption tabular-nums text-fg-subtle">
            {communities.length} total
          </span>
        )}
      </div>

      {communities.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {isSelf ? (
            <>
              You haven&apos;t joined any groups yet.{' '}
              <Link href="/discover" className="text-link hover:underline">
                Discover communities
              </Link>
            </>
          ) : (
            'No groups you can see.'
          )}
        </p>
      ) : (
        <ul className="space-y-1">
          {communities.map((community) => (
            <li key={community.id}>
              <Link
                href={`/${community.slug}`}
                className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-2"
              >
                <CommunityIcon name={community.name} iconPath={community.iconPath} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-fg">{community.name}</span>
                    {community.inCommon && (
                      <span className="inline-flex h-5 shrink-0 items-center rounded-md bg-accent-soft px-1.5 text-caption font-semibold text-link">
                        In common
                      </span>
                    )}
                  </span>
                  <span className="block text-caption text-fg-subtle">
                    <span className="tabular-nums">{community.memberCount.toLocaleString()}</span>{' '}
                    {community.memberCount === 1 ? 'member' : 'members'}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
