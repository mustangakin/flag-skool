'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { removeAvatar, uploadAvatar } from '@/actions/profiles'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Check } from 'lucide-react'

type AvatarUploaderProps = {
  currentUrl: string | null
  name: string
}

const MAX_BYTES = 2 * 1024 * 1024

export function AvatarUploader({ currentUrl, name }: AvatarUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [isRemoving, startRemoving] = useTransition()
  const router = useRouter()

  function pick(file: File | undefined) {
    setError(null)
    setSaved(false)
    if (!file) {
      setPreview(null)
      return
    }
    // Check here too, so an oversized file is caught before it's sent anywhere.
    if (file.size > MAX_BYTES) {
      setPreview(null)
      setError('Image must be under 2 MB. Try a smaller crop.')
      return
    }
    setPreview(URL.createObjectURL(file))
  }

  function submit() {
    const file = fileRef.current?.files?.[0]
    if (!file) {
      setError('Choose an image first.')
      return
    }
    setError(null)
    startTransition(async () => {
      const result = await uploadAvatar(file)
      if (result.success) {
        setSaved(true)
        setPreview(null)
        if (fileRef.current) fileRef.current.value = ''
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  function remove() {
    setError(null)
    setSaved(false)
    startRemoving(async () => {
      const result = await removeAvatar()
      if (result.success) {
        setPreview(null)
        if (fileRef.current) fileRef.current.value = ''
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-5 rounded-card border border-border p-4">
      <Avatar src={preview ?? currentUrl} name={name} size="xl" />

      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm font-medium text-fg">Profile picture</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          aria-label="Choose a profile picture"
          className="block w-full max-w-sm rounded-lg border border-border bg-surface-2/60 px-3 py-1.5 text-xs text-fg-muted file:mr-3 file:rounded-md file:border-0 file:bg-accent/10 file:px-2 file:py-1 file:text-xs file:font-medium file:text-accent"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <p className="text-xs text-fg-subtle">Square images look best. PNG or JPG, up to 2 MB.</p>

        <div className="flex items-center gap-3 pt-1">
          <Button type="button" variant="secondary" size="sm" isLoading={isPending} onClick={submit}>
            {preview ? 'Save picture' : 'Upload'}
          </Button>
          {currentUrl && !preview && (
            <Button type="button" variant="ghost" size="sm" isLoading={isRemoving} onClick={remove}>
              Remove picture
            </Button>
          )}
          {saved && (
            <span role="status" className="flex items-center gap-1 text-sm text-success">
              <Check size={14} aria-hidden />
              Saved
            </span>
          )}
        </div>

        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
