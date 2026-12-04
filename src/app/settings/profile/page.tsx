import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { AvatarUploader } from '@/components/settings/avatar-uploader'
import { ProfileForm, type ProfileFormValues } from '@/components/settings/profile-form'
import { needsOnboarding } from '@/lib/onboarding'
import { safeRedirectPath } from '@/lib/safe-redirect'

export const metadata: Metadata = { title: 'Profile — Settings' }

export default async function ProfileSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profile = await prisma.profile.findUnique({ where: { id: user.id } })

  const initial: ProfileFormValues = {
    fullName: profile?.full_name ?? '',
    handle: profile?.handle ?? '',
    bio: profile?.bio ?? '',
    location: profile?.location ?? '',
    website: profile?.website_url ?? '',
    twitter: profile?.twitter_url ?? '',
    instagram: profile?.instagram_url ?? '',
    youtube: profile?.youtube_url ?? '',
    linkedin: profile?.linkedin_url ?? '',
  }

  const onboarding = needsOnboarding(user.user_metadata)

  return (
    <div>
      <h1 className="mb-6 text-title-lg text-fg">{onboarding ? 'Complete your profile' : 'Profile'}</h1>
      {onboarding && (
        <p role="status" className="mb-6 rounded-card border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-fg">
          Welcome to Flag Skool! Add a photo, check your name and handle, and add at least one social
          link so other members know who you are.
        </p>
      )}
      <div className="mb-6">
        <AvatarUploader
          currentUrl={profile?.avatar_url ?? null}
          name={profile?.full_name ?? 'Member'}
        />
      </div>
      <ProfileForm
        initial={initial}
        onboarding={onboarding}
        next={onboarding ? safeRedirectPath(next) : undefined}
      />
    </div>
  )
}
