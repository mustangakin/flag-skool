'use client'

import { useRef, useState, useTransition } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { updateCommunitySettings, uploadCommunityAsset } from '@/actions/admin/community-settings'
import { Button } from '@/components/ui/button'
import { ProUpgradeNotice } from '../settings-ui'
import { isProPlan } from '@/lib/plans'
import { shrinkForUpload } from '@/lib/shrink-image'
import type { CommunitySettings } from '../types'
import { fieldControlClasses, fieldLabelClasses } from '@/components/ui/field'
import { Globe, Lock } from 'lucide-react'
import { ChoiceCard } from '@/components/ui/choice-card'
import { LinksEditor } from './links-editor'

type UploadKind = 'icon' | 'cover'

function UploadBox({
  kind,
  url,
  onUploaded,
  label,
  hint,
  aspect,
}: {
  kind: UploadKind
  url: string | null
  onUploaded: (url: string) => void
  label: string
  hint: string
  aspect: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFile(file: File) {
    setError(null)
    setBusy(true)
    try {
      const fd = new FormData()
      fd.set('file', await shrinkForUpload(file))
      fd.set('kind', kind)
      const result = await uploadCommunityAsset(fd)
      if (result.success) onUploaded(result.url)
      else setError(result.error)
    } catch {
      setError('Upload failed. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`relative ${aspect} shrink-0 overflow-hidden rounded-lg border border-dashed border-border-strong bg-surface-2 text-xs font-medium text-link transition-colors hover:bg-surface-3`}
      >
        {url ? (
          <Image src={url} alt={label} fill className="object-cover" sizes="120px" />
        ) : (
          <span className="grid h-full w-full place-items-center">{busy ? '…' : 'Upload'}</span>
        )}
      </button>
      <div>
        <p className="text-sm font-semibold text-fg">{label}</p>
        <p className="text-xs text-fg-subtle">{hint}</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-2 rounded-lg border border-border-strong px-3 py-1.5 text-xs font-semibold text-fg-muted hover:bg-surface-2 hover:text-fg"
        >
          {busy ? 'Uploading…' : 'CHANGE'}
        </button>
        {error && <p className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleFile(f)
        }}
      />
    </div>
  )
}

export function GeneralTab({ community }: { community: CommunitySettings }) {
  const isPro = isProPlan(community.plan)
  const [name, setName] = useState(community.name)
  const [description, setDescription] = useState(community.description ?? '')
  const [slug, setSlug] = useState(community.slug)
  const [editingUrl, setEditingUrl] = useState(false)
  const [isPrivate, setIsPrivate] = useState(community.isPrivate)
  const [iconUrl, setIconUrl] = useState(community.iconPath)
  const [coverUrl, setCoverUrl] = useState(community.coverImagePath)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function save() {
    setError(null)
    setSaved(null)
    startTransition(async () => {
      const result = await updateCommunitySettings({
        name: name.trim(),
        description: description.trim() || null,
        slug,
        isPrivate,
        iconPath: iconUrl,
        coverImagePath: coverUrl,
      })
      if (result.success) {
        setSaved(result.notice ?? 'Saved.')
        router.refresh()
      } else {
        setError(result.error)
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-8">
        <UploadBox kind="icon" url={iconUrl} onUploaded={setIconUrl} label="Icon" hint="Recommended: 128×128" aspect="size-20" />
        <UploadBox kind="cover" url={coverUrl} onUploaded={setCoverUrl} label="Cover" hint="Recommended: 1084×576" aspect="h-20 w-40" />
      </div>

      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
          Group name <span className="text-caption font-normal tabular-nums text-fg-subtle">{name.length} / 50</span>
        </span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 50))}
          className={`${fieldControlClasses} h-11 w-full px-4 md:text-sm`}
        />
      </label>

      <label className="block">
        <span className={`${fieldLabelClasses} mb-1.5 flex items-center justify-between`}>
          Group description <span className="text-caption font-normal tabular-nums text-fg-subtle">{description.length} / 500</span>
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value.slice(0, 500))}
          rows={3}
          className={`${fieldControlClasses} w-full resize-y px-4 py-3 md:text-sm`}
        />
      </label>

      {isPro ? (
        <div className="flex items-center justify-between gap-4 rounded-card border border-border p-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-fg">Custom URL</p>
            {editingUrl ? (
              <input
                aria-label="Community URL"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                className={`${fieldControlClasses} mt-1 h-9 w-full px-3 md:text-sm`}
              />
            ) : (
              <p className="mt-0.5 truncate text-sm text-fg-muted">flagskool.com/{slug}</p>
            )}
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditingUrl((v) => !v)}>
            {editingUrl ? 'Done' : 'Change URL'}
          </Button>
        </div>
      ) : (
        <ProUpgradeNotice feature="Custom URL" slug={community.slug} />
      )}

      <div role="radiogroup" aria-label="Privacy" className="grid gap-2 sm:grid-cols-2">
        <ChoiceCard
          icon={Lock}
          title="Private"
          description="Only members can see what's inside."
          selected={isPrivate}
          onSelect={() => setIsPrivate(true)}
        />
        <ChoiceCard
          icon={Globe}
          title="Public"
          description="Anyone can see what's inside. Only members can post."
          selected={!isPrivate}
          onSelect={() => setIsPrivate(false)}
        />
      </div>

      {community.ownerEmail && (
        <p className="text-sm text-fg-muted">
          <span className="font-semibold text-fg">Support email:</span> {community.ownerEmail}
        </p>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {saved && <p role="status" className="text-sm text-success">{saved}</p>}

      <div className="flex justify-end border-t border-border pt-4">
        <Button onClick={save} isLoading={isPending}>Save changes</Button>
      </div>

      <LinksEditor initialLinks={community.links} />
    </div>
  )
}
