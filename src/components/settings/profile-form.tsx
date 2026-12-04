'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { updateProfile } from '@/actions/profiles'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { hasSocialLink, SOCIAL_LINK_REQUIRED } from '@/lib/validations/profile'

export type ProfileFormValues = {
  fullName: string
  handle: string
  bio: string
  location: string
  website: string
  twitter: string
  instagram: string
  youtube: string
  linkedin: string
}

export function ProfileForm({
  initial,
  onboarding = false,
  next,
}: {
  initial: ProfileFormValues
  /** New account: at least one social link is required, then continue to `next`. */
  onboarding?: boolean
  next?: string
}) {
  const [values, setValues] = useState<ProfileFormValues>(initial)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function set<K extends keyof ProfileFormValues>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }))
    setSaved(false)
  }

  function submit() {
    setError(null)
    if (onboarding && !hasSocialLink(values)) {
      setError(SOCIAL_LINK_REQUIRED)
      return
    }
    startTransition(async () => {
      const result = await updateProfile(values)
      if (result.success) {
        setSaved(true)
        if (onboarding) {
          router.replace(next ?? '/discover')
          return
        }
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-5">
      <Input label="Full name" value={values.fullName} onChange={(e) => set('fullName', e.target.value)} required />
      <Input
        label="Handle"
        value={values.handle}
        onChange={(e) => set('handle', e.target.value)}
        hint="Your profile URL: flagskool.com/u/your-handle. 3–30 chars, lowercase, hyphens."
      />
      <Textarea label="Bio" value={values.bio} onChange={(e) => set('bio', e.target.value)} hint="Up to 300 characters." />
      <Input label="Location" value={values.location} onChange={(e) => set('location', e.target.value)} />

      <fieldset className="space-y-4 rounded-card border border-border p-4">
        <legend className="px-1 text-sm font-medium text-fg-muted">
          Social links{onboarding && <span className="text-fg-subtle"> (add at least one)</span>}
        </legend>
        <Input label="Website" value={values.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
        <Input label="X (Twitter)" value={values.twitter} onChange={(e) => set('twitter', e.target.value)} placeholder="https://x.com/…" />
        <Input label="Instagram" value={values.instagram} onChange={(e) => set('instagram', e.target.value)} placeholder="https://instagram.com/…" />
        <Input label="YouTube" value={values.youtube} onChange={(e) => set('youtube', e.target.value)} placeholder="https://youtube.com/@…" />
        <Input label="LinkedIn" value={values.linkedin} onChange={(e) => set('linkedin', e.target.value)} placeholder="https://linkedin.com/in/…" />
      </fieldset>

      {error && <p className="text-sm text-danger">{error}</p>}
      {saved && <p className="text-sm text-success">Profile saved.</p>}

      <Button onClick={submit} isLoading={isPending}>{onboarding ? 'Save and continue' : 'Save profile'}</Button>
    </div>
  )
}
