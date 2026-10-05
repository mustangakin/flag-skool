/**
 * What a community must have before it can appear in Discover. Pure, so the
 * Discovery tab (live checklist) and the settings action (server enforcement)
 * share one definition.
 */

export const MIN_DISCOVERY_DESCRIPTION = 30

export type ListingFields = {
  iconPath: string | null
  coverImagePath: string | null
  description: string | null
  discoveryCategory: string | null
  keywords: string | null
}

export type ListingChecklistItem = { key: keyof ListingFields; label: string; done: boolean }

export function getListingChecklist(c: ListingFields): ListingChecklistItem[] {
  return [
    { key: 'iconPath', label: 'Add a community icon', done: Boolean(c.iconPath) },
    { key: 'coverImagePath', label: 'Add a cover image', done: Boolean(c.coverImagePath) },
    {
      key: 'description',
      label: `Write a description (${MIN_DISCOVERY_DESCRIPTION}+ characters)`,
      done: (c.description?.trim().length ?? 0) >= MIN_DISCOVERY_DESCRIPTION,
    },
    { key: 'discoveryCategory', label: 'Pick a category', done: Boolean(c.discoveryCategory?.trim()) },
    { key: 'keywords', label: 'Add search keywords', done: Boolean(c.keywords?.trim()) },
  ]
}

export function isListingQualified(c: ListingFields): boolean {
  return getListingChecklist(c).every((item) => item.done)
}

/** Labels of the unfinished items, for error messages. */
export function missingListingItems(c: ListingFields): string[] {
  return getListingChecklist(c)
    .filter((item) => !item.done)
    .map((item) => item.label)
}
