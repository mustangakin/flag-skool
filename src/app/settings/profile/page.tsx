import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { AvatarUploader } from '@/components/settings/avatar-uploader'
import { ProfileForm, type ProfileFormValues } from '@/components/settings/profile-form'

export const metadata: Metadata = { title: 'Profile — Settings' }

export default async function ProfileSettingsPage() {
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

  return (
    <div>
      <h1 className="mb-6 text-xl font-bold text-fg">Profile</h1>
      <div className="mb-6">
        <AvatarUploader
          currentUrl={profile?.avatar_url ?? null}
          name={profile?.full_name ?? 'Member'}
        />
      </div>
      <ProfileForm initial={initial} />
    </div>
  )
}
