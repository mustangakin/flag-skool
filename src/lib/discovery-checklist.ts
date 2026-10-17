/**
 * What a community must complete before it can appear on /discover. Shared by
 * the admin Discovery tab (live checklist), the settings action (blocks
 * listing) and the Discover query (hides listed communities that stopped
 * qualifying). Pure, so it is safe to import from client components.
 */

export const DISCOVERY_MIN_DESCRIPTION = 30

export type DiscoveryFields = {
  iconPath: string | null
  coverImagePath: string | null
  description: string | null
  discoveryCategory: string | null
  keywords: string | null
}

export type DiscoveryChecklistItem = { id: keyof DiscoveryFields; label: string; done: boolean }

function filled(value: string | null): boolean {
  return Boolean(value && value.trim())
}

export function discoveryChecklist(f: DiscoveryFields): DiscoveryChecklistItem[] {
  return [
    { id: 'iconPath', label: 'Add a community icon', done: filled(f.iconPath) },
    { id: 'coverImagePath', label: 'Add a cover image', done: filled(f.coverImagePath) },
    {
      id: 'description',
      label: 'Write a description',
      done: (f.description?.trim().length ?? 0) >= DISCOVERY_MIN_DESCRIPTION,
    },
    { id: 'discoveryCategory', label: 'Pick a category', done: filled(f.discoveryCategory) },
    { id: 'keywords', label: 'Add search keywords', done: filled(f.keywords) },
  ]
}

export function missingDiscoveryItems(f: DiscoveryFields): string[] {
  return discoveryChecklist(f)
    .filter((c) => !c.done)
    .map((c) => c.label)
}

export function isDiscoveryQualified(f: DiscoveryFields): boolean {
  return missingDiscoveryItems(f).length === 0
}
