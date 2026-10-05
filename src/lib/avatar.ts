/** Public storage bucket that holds profile pictures, one folder per user id. */
export const AVATAR_BUCKET = 'avatars'

/**
 * Full storage paths in a user's avatar folder that should be removed, given the
 * file names a folder listing returned. `keepPath` (the picture just uploaded) is
 * kept; pass null to clear the whole folder (remove picture, delete account).
 */
export function avatarPathsToRemove(userId: string, fileNames: readonly string[], keepPath: string | null): string[] {
  return fileNames
    .filter((name) => name && !name.startsWith('.'))
    .map((name) => `${userId}/${name}`)
    .filter((path) => path !== keepPath)
}
