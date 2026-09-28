'use client'

import { useState, type ReactNode } from 'react'
import { ImagePlus, Pencil } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { buttonClasses } from '@/components/ui/button-classes'
import type { AboutMediaItem } from '@/lib/about-media'
import { AboutGallery } from './about-gallery'
import { AboutEditor } from './about-editor'

type AboutPanelProps = {
  name: string
  media: AboutMediaItem[]
  /** The long About text as saved (empty when never written). */
  description: string
  /** Shown when no long description exists yet (the short group description). */
  fallbackDescription: string | null
  meta: ReactNode
  canEdit: boolean
}

/** The main About card: title, gallery, meta row and description; admins can edit in place. */
export function AboutPanel({ name, media: savedMedia, description: savedDescription, fallbackDescription, meta, canEdit }: AboutPanelProps) {
  const [editing, setEditing] = useState(false)
  // What the admin just saved; shown until the server refresh brings it back as props.
  const [justSaved, setJustSaved] = useState<{ media: AboutMediaItem[]; description: string } | null>(null)
  const media = justSaved?.media ?? savedMedia
  const description = justSaved?.description ?? savedDescription
  const text = description || fallbackDescription

  return (
    <Card as="section" aria-labelledby="about-title" className="p-5 sm:p-8">
      <div className="mb-5 flex items-start justify-between gap-4">
        <h1 id="about-title" className="text-title-lg text-fg">
          {name}
        </h1>
        {canEdit && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={`shrink-0 ${buttonClasses({ variant: 'secondary', size: 'sm' })}`}
          >
            <Pencil size={16} aria-hidden />
            Edit
          </button>
        )}
      </div>

      {editing ? (
        <AboutEditor
          media={media}
          description={description}
          onCancel={() => setEditing(false)}
          onSaved={(saved) => {
            setJustSaved(saved)
            setEditing(false)
          }}
        />
      ) : (
        <>
          {media.length > 0 ? (
            // key: after a save the gallery starts again on its first item.
            <AboutGallery key={JSON.stringify(media)} media={media} name={name} />
          ) : (
            canEdit && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong text-sm font-semibold text-fg-muted transition-colors hover:border-fg-subtle hover:text-fg"
              >
                <ImagePlus size={24} aria-hidden />
                Upload images or add video links
              </button>
            )
          )}

          <div className="mt-6">{meta}</div>

          {text ? (
            <div className="mt-6 max-w-[68ch] whitespace-pre-line break-words leading-relaxed text-fg">
              {text}
            </div>
          ) : (
            canEdit && (
              <p className="mt-6 text-sm text-fg-muted">
                No description yet. Tell people what this group is and what they get by joining.
              </p>
            )
          )}
        </>
      )}
    </Card>
  )
}
