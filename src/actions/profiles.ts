'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { prisma } from '@/lib/prisma'
import { computeLevel } from '@/lib/gamification'
import { dayKeyInTz } from '@/lib/dates'
import { WEEKS } from '@/lib/activity-grid'
import {
  accountSchema,
  deleteAccountSchema,
  deletedHandle,
  DELETED_MEMBER_NAME,
  hasSocialLink,
  SOCIAL_LINK_REQUIRED,
  updateProfileSchema,
} from '@/lib/validations/profile'
import { needsOnboarding, PROFILE_INCOMPLETE_KEY } from '@/lib/onboarding'
import { optimizeImageUpload } from '@/lib/image-upload'
import { AVATAR_BUCKET, avatarPathsToRemove } from '@/lib/avatar'

export type ProfileView = {
  id: string
  name: string
  handle: string | null
  avatarUrl: string | null
  bio: string | null
  location: string | null
  level: number
  points: number
  online: boolean
  lastSeenAt: string | null
  joinedAt: string | null
  followerCount: number
  followingCount: number
  isFollowedByViewer: boolean
  isSelf: boolean
  socials: {
    website: string | null
    twitter: string | null
    instagram: string | null
    youtube: string | null
    linkedin: string | null
  }
}

export type HeatmapCell = { date: string; count: number }

const ONLINE_WINDOW_MS = 5 * 60 * 1000

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Public member profile by handle OR user id (viewer-aware for follow state /
 * self). Accepting the id as a fallback keeps profiles reachable even when a
 * member has no handle yet.
 */
export async function getProfileByHandle(handleOrId: string): Promise<ProfileView | null> {
  // A profile is a global member card, not community-scoped — any signed-in user
  // may view it. (Gating on community membership here wrongly 404s the /u/ route,
  // which carries no community context.)
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const viewerId = user.id

  const profile = await prisma.profile.findUnique({
    where: UUID_RE.test(handleOrId) ? { id: handleOrId } : { handle: handleOrId },
    select: {
      id: true,
      full_name: true,
      handle: true,
      avatar_url: true,
      bio: true,
      location: true,
      points: true,
      last_seen_at: true,
      online_visible: true,
      website_url: true,
      twitter_url: true,
      instagram_url: true,
      youtube_url: true,
      linkedin_url: true,
      archived_at: true,
    },
  })
  // Archived profiles (deleted accounts) are kept for investigations but never shown.
  if (!profile || profile.archived_at) return null

  const [followerCount, followingCount, followEdge, earliestMembership] = await Promise.all([
    prisma.follow.count({ where: { followee_id: profile.id } }),
    prisma.follow.count({ where: { follower_id: profile.id } }),
    prisma.follow.findUnique({
      where: { follower_id_followee_id: { follower_id: viewerId, followee_id: profile.id } },
      select: { id: true },
    }),
    prisma.membership.findFirst({
      where: { user_id: profile.id },
      orderBy: { joined_at: 'asc' },
      select: { joined_at: true },
    }),
  ])

  const online =
    profile.online_visible &&
    profile.last_seen_at !== null &&
    Date.now() - profile.last_seen_at.getTime() < ONLINE_WINDOW_MS

  return {
    id: profile.id,
    name: profile.full_name ?? 'Member',
    handle: profile.handle,
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    location: profile.location,
    level: computeLevel(profile.points),
    points: profile.points,
    online,
    lastSeenAt: profile.last_seen_at && profile.online_visible ? profile.last_seen_at.toISOString() : null,
    joinedAt: earliestMembership?.joined_at.toISOString() ?? null,
    followerCount,
    followingCount,
    isFollowedByViewer: followEdge !== null,
    isSelf: profile.id === viewerId,
    socials: {
      website: profile.website_url,
      twitter: profile.twitter_url,
      instagram: profile.instagram_url,
      youtube: profile.youtube_url,
      linkedin: profile.linkedin_url,
    },
  }
}

type SaveResult = { success: true } | { success: false; error: string }

/** Update the signed-in member's profile (name, handle, bio, location, socials). */
export async function updateProfile(input: unknown): Promise<SaveResult> {
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Invalid profile.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Not signed in.' }

  const data = parsed.data

  // New accounts must add at least one social link to finish onboarding.
  const onboarding = needsOnboarding(user.user_metadata)
  if (onboarding && !hasSocialLink(data)) {
    return { success: false, error: SOCIAL_LINK_REQUIRED }
  }

  // Enforce handle uniqueness (case-insensitive already lowercased) if set.
  if (data.handle) {
    const taken = await prisma.profile.findFirst({
      where: { handle: data.handle, id: { not: user.id } },
      select: { id: true },
    })
    if (taken) return { success: false, error: 'That handle is already taken.' }
  }

  try {
    await prisma.profile.update({
      where: { id: user.id },
      data: {
        full_name: data.fullName,
        handle: data.handle,
        bio: data.bio,
        location: data.location,
        website_url: data.website,
        twitter_url: data.twitter,
        instagram_url: data.instagram,
        youtube_url: data.youtube,
        linkedin_url: data.linkedin,
      },
    })
  } catch {
    return { success: false, error: 'Could not save your profile.' }
  }

  if (onboarding) {
    const { error: flagError } = await supabase.auth.updateUser({ data: { [PROFILE_INCOMPLETE_KEY]: false } })
    if (flagError) {
      console.error('[profile] could not finish onboarding', flagError.message)
      return { success: false, error: 'Profile saved, but we could not finish setup. Please try again.' }
    }
  }

  revalidatePath('/settings/profile')
  if (data.handle) revalidatePath(`/u/${data.handle}`)
  return { success: true }
}

/**
 * 2 MB, not the 4 MB the image buckets allow: this file is POSTed to a Server
 * Action, so it also has to clear the platform's request body limit.
 */
const AVATAR_MAX_BYTES = 2 * 1024 * 1024

/** Best effort: remove a user's avatar files except `keepPath`. A leftover file is harmless. */
async function removeAvatarFiles(userId: string, keepPath: string | null): Promise<void> {
  const bucket = createAdminClient().storage.from(AVATAR_BUCKET)
  const { data: files, error: listError } = await bucket.list(userId)
  if (listError) {
    console.error('[avatar] could not list files', userId, listError)
    return
  }
  const paths = avatarPathsToRemove(userId, (files ?? []).map((f) => f.name), keepPath)
  if (paths.length === 0) return
  const { error } = await bucket.remove(paths)
  if (error) console.error('[avatar] could not remove files', userId, error)
}

/**
 * Set the signed-in member's profile picture. Until this existed `avatar_url` was
 * read in a dozen places and written nowhere, so nobody could add one.
 */
export async function uploadAvatar(file: File): Promise<SaveResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Not signed in.' }

  if (!file || file.size === 0) return { success: false, error: 'Choose an image first.' }
  if (!file.type.startsWith('image/')) return { success: false, error: 'That file is not an image.' }
  if (file.size > AVATAR_MAX_BYTES) {
    return { success: false, error: 'Image must be under 2 MB. Try a smaller crop.' }
  }

  // Square-crop to 256px WebP: avatars never render bigger than that.
  let image: Awaited<ReturnType<typeof optimizeImageUpload>>
  try {
    image = await optimizeImageUpload(Buffer.from(await file.arrayBuffer()), 'icon')
  } catch {
    return { success: false, error: 'That file is not an image we can read.' }
  }
  // Timestamped so the CDN and next/image serve the new picture immediately
  // instead of a cached copy of the old one at the same key.
  const path = `${user.id}/avatar-${Date.now()}.${image.ext}`

  const admin = createAdminClient()
  const { error: uploadError } = await admin.storage
    .from(AVATAR_BUCKET)
    .upload(path, image.buffer, { contentType: image.contentType, upsert: true })
  if (uploadError) {
    return { success: false, error: `Upload failed: ${uploadError.message}` }
  }

  const { data } = admin.storage.from(AVATAR_BUCKET).getPublicUrl(path)

  const profile = await prisma.profile.update({
    where: { id: user.id },
    data: { avatar_url: data.publicUrl },
    select: { handle: true },
  })
  await removeAvatarFiles(user.id, path)

  revalidatePath('/settings/profile')
  revalidatePath('/[communitySlug]', 'layout')
  if (profile.handle) revalidatePath(`/u/${profile.handle}`)
  return { success: true }
}

/** Remove the signed-in member's profile picture; their initials show instead. */
export async function removeAvatar(): Promise<SaveResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Not signed in.' }

  const profile = await prisma.profile.update({
    where: { id: user.id },
    data: { avatar_url: null },
    select: { handle: true },
  })
  await removeAvatarFiles(user.id, null)

  revalidatePath('/settings/profile')
  revalidatePath('/[communitySlug]', 'layout')
  if (profile.handle) revalidatePath(`/u/${profile.handle}`)
  return { success: true }
}

/**
 * Permanently delete the signed-in member's account. Their posts and comments stay
 * (so threads still read) but show as "Deleted member": the profile is anonymised,
 * the saved card is forgotten, the picture is removed and the login is deleted.
 * Payment and enrollment rows are kept for the books. Community owners must hand
 * over or close their community first, since it carries a subscription and payouts.
 */
export async function deleteAccount(input: unknown): Promise<SaveResult> {
  const parsed = deleteAccountSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Confirm to continue.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Not signed in.' }

  const ownedCount = await prisma.community.count({ where: { owner_id: user.id } })
  if (ownedCount > 0) {
    return {
      success: false,
      error: 'You own a community. Transfer or close it before deleting your account.',
    }
  }

  await prisma.profile.update({
    where: { id: user.id },
    data: {
      full_name: DELETED_MEMBER_NAME,
      handle: deletedHandle(user.id),
      avatar_url: null,
      role: 'student',
      bio: null,
      location: null,
      website_url: null,
      twitter_url: null,
      instagram_url: null,
      youtube_url: null,
      linkedin_url: null,
      online_visible: false,
      digest_opt_in: false,
      paystack_authorization_code: null,
      card_last4: null,
      card_brand: null,
    },
  })
  await removeAvatarFiles(user.id, null)

  const { error: deleteError } = await createAdminClient().auth.admin.deleteUser(user.id)
  if (deleteError) {
    console.error('[deleteAccount] could not delete auth user', user.id, deleteError)
    return { success: false, error: 'We couldn’t delete your account. Try again, or contact support.' }
  }

  // The on_auth_user_deleted trigger does this too; repeat it here so the app never
  // depends on a hand-applied trigger. Every statement is idempotent.
  await prisma.$transaction([
    prisma.profile.update({ where: { id: user.id }, data: { archived_at: new Date() } }),
    prisma.membership.updateMany({
      where: { user_id: user.id, status: 'active' },
      data: { status: 'canceled' },
    }),
    prisma.communityAdmin.deleteMany({ where: { user_id: user.id } }),
    // Co-Host: drop their private answers and redact what they asked. Shared
    // (public) answers stay, like their comments, under "Deleted member".
    prisma.agentReply.deleteMany({ where: { asker_id: user.id, visibility: 'private' } }),
    prisma.agentRun.updateMany({ where: { principal_id: user.id }, data: { input_text: '[deleted]', tool_trace: [] } }),
  ])

  // The login is gone; clear this browser's session cookies too.
  await supabase.auth.signOut().catch(() => undefined)
  redirect('/')
}

/** Update account preferences: timezone and online visibility. */
export async function updateAccount(input: unknown): Promise<SaveResult> {
  const parsed = accountSchema.safeParse(input)
  if (!parsed.success) return { success: false, error: 'Invalid account settings.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { success: false, error: 'Not signed in.' }

  await prisma.profile.update({
    where: { id: user.id },
    data: { timezone: parsed.data.timezone, online_visible: parsed.data.onlineVisible },
  })
  revalidatePath('/settings/account')
  return { success: true }
}

/** Per-day contribution counts (posts + comments) covering the 53-week activity calendar. */
export async function getActivityHeatmap(userId: string, timeZone: string): Promise<HeatmapCell[]> {
  // The calendar spans up to 371 days; a day of slack covers timezone offsets.
  const since = new Date()
  since.setDate(since.getDate() - (WEEKS * 7 + 1))

  const [posts, comments] = await Promise.all([
    prisma.post.findMany({ where: { author_id: userId, created_at: { gte: since } }, select: { created_at: true } }),
    prisma.comment.findMany({ where: { author_id: userId, created_at: { gte: since } }, select: { created_at: true } }),
  ])

  const counts = new Map<string, number>()
  for (const { created_at } of [...posts, ...comments]) {
    const key = dayKeyInTz(created_at, timeZone)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return [...counts.entries()].map(([date, count]) => ({ date, count }))
}
