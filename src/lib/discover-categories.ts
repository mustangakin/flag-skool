/**
 * Discover category vocabulary. Plain module (no server-only / Prisma) so both
 * the server data layer and client filter UI can import it.
 */
export const DISCOVER_CATEGORIES = [
  'Business',
  'Money',
  'Personal development',
  'Health & fitness',
  'Tech',
  'Career',
  'Content creation',
  'Education',
  'Relationships',
  'Spirituality',
  'Hobbies',
] as const
