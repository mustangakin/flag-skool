'use client'

import { useEffect, useRef, useState } from 'react'
import {
  saveLessonPage,
  uploadLessonImage,
  getSignedResourceUploadUrl,
  getSignedVideoUploadUrl,
} from '@/actions/lessons'
import { parseVideoUrl } from '@/lib/about-media'
import { toSafeLink } from '@/lib/links'
import { formatClock } from '@/lib/utils'
import { LESSON_PAGE_LIMITS } from '@/lib/validations/course'
import { readVideoDuration, uploadWithProgress } from '@/lib/video-upload'
import { EmbeddedVideo } from '@/components/video/embedded-video'
import { EditorField, EditorModal } from './editor-modal'
import { PageEditorToolbar, type ToolbarAction } from './page-editor-toolbar'
import { ResourceIcon } from './page-viewer'
import { DotsIcon, Menu, MenuItem } from './classroom-menu'
import type { LessonResourceItem } from './course-player'

export type SavedLessonPage = {
  title: string
  content_html: string
  video_storage_path: string | null
  published: boolean
  transcript: string | null
  resources: LessonResourceItem[]
  duration_seconds: number | null
}

interface PageEditorProps {
  lessonId: string
  initialTitle: string
  initialContent: string
  initialVideoUrl?: string | null
  initialPublished: boolean
  initialTranscript?: string | null
  initialResources?: LessonResourceItem[]
  initialDurationSeconds?: number | null
  signedVideoUrl?: string | null
  onSave: (saved: SavedLessonPage) => void
  onCancel: () => void
}

type Modal = 'link' | 'video' | 'resource-link' | null
type Upload = { kind: 'video' | 'file'; name: string; percent: number } | null

const RESOURCE_LABEL_MAX = 34 // Skool's resource-link label limit

export function PageEditor({
  lessonId,
  initialTitle,
  initialContent,
  initialVideoUrl,
  initialPublished,
  initialTranscript,
  initialResources = [],
  initialDurationSeconds,
  signedVideoUrl,
  onSave,
  onCancel,
}: PageEditorProps) {
  const [title, setTitle] = useState(initialTitle)
  const [videoUrl, setVideoUrl] = useState(initialVideoUrl ?? '')
  const [durationSeconds, setDurationSeconds] = useState<number | null>(initialDurationSeconds ?? null)
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null)
  const [published, setPublished] = useState(initialPublished)
  const [transcript, setTranscript] = useState(initialTranscript ?? '')
  const [showTranscript, setShowTranscript] = useState(Boolean(initialTranscript?.trim()))
  const [resources, setResources] = useState<LessonResourceItem[]>(initialResources)
  const [dirty, setDirty] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [modalError, setModalError] = useState<string | null>(null)
  const [fieldA, setFieldA] = useState('') // link label / resource label / video URL
  const [fieldB, setFieldB] = useState('') // link URL / resource URL
  const [menu, setMenu] = useState<'add' | 'video' | null>(null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [upload, setUpload] = useState<Upload>(null)

  const editorRef = useRef<HTMLDivElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const selectionRef = useRef<Range | null>(null)

  // The body is uncontrolled (contentEditable); seed it once per page. The
  // content arrives already sanitized from the server.
  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = initialContent || '<p><br></p>'
  }, [initialContent])

  // Release the local preview of a just-uploaded video.
  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl)
    }
  }, [localPreviewUrl])

  // Stop an in-flight upload if the editor closes.
  useEffect(() => () => abortRef.current?.abort(), [])

  function markDirty() {
    if (!dirty) setDirty(true)
  }

  function saveSelection() {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      selectionRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  function restoreSelection() {
    editorRef.current?.focus()
    const sel = window.getSelection()
    if (sel && selectionRef.current) {
      sel.removeAllRanges()
      sel.addRange(selectionRef.current)
    }
  }

  function exec(command: string, value?: string) {
    editorRef.current?.focus()
    document.execCommand(command, false, value)
    markDirty()
  }

  /** Insert a DOM node at the caret; building nodes (not strings) keeps URLs and text escaped. */
  function insertNode(node: HTMLElement, trailing = '&nbsp;') {
    restoreSelection()
    document.execCommand('insertHTML', false, node.outerHTML + trailing)
    markDirty()
  }

  function handleToolbar(action: ToolbarAction) {
    switch (action) {
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
        return exec('formatBlock', `<${action}>`)
      case 'bold':
        return exec('bold')
      case 'italic':
        return exec('italic')
      case 'strike':
        return exec('strikeThrough')
      case 'bullets':
        return exec('insertUnorderedList')
      case 'numbers':
        return exec('insertOrderedList')
      case 'quote':
        return exec('formatBlock', '<blockquote>')
      case 'divider':
        return exec('insertHorizontalRule')
      case 'code': {
        saveSelection()
        const text = window.getSelection()?.toString()
        if (!text) return
        const code = document.createElement('code')
        code.textContent = text
        return insertNode(code, '')
      }
      case 'codeblock': {
        saveSelection()
        const pre = document.createElement('pre')
        const code = document.createElement('code')
        code.textContent = window.getSelection()?.toString() || ' '
        pre.appendChild(code)
        return insertNode(pre, '<p><br></p>')
      }
      case 'image':
        saveSelection()
        return imageInputRef.current?.click()
      case 'link':
        saveSelection()
        return openModal('link', window.getSelection()?.toString().trim() ?? '')
      case 'video':
        return openModal('video', parseVideoUrl(videoUrl) ? videoUrl : '')
    }
  }

  function openModal(which: Modal, a = '', b = '') {
    setFieldA(a)
    setFieldB(b)
    setModalError(null)
    setModal(which)
    setMenu(null)
  }

  function closeModal() {
    setModal(null)
    setModalError(null)
  }

  function confirmLink() {
    const href = toSafeLink(fieldB)
    if (!href) return setModalError('Enter a valid web address.')
    const a = document.createElement('a')
    a.href = href
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.textContent = fieldA.trim() || href
    closeModal()
    insertNode(a)
  }

  function confirmVideoLink() {
    const url = fieldA.trim()
    if (!parseVideoUrl(url)) return setModalError('Paste a YouTube, Loom, Vimeo or Wistia link.')
    setVideoUrl(url)
    setDurationSeconds(null)
    setLocalPreviewUrl(null)
    markDirty()
    closeModal()
  }

  function confirmResourceLink() {
    const url = toSafeLink(fieldB)
    if (!url) return setModalError('Enter a valid web address.')
    setResources((prev) => [
      ...prev,
      { title: fieldA.trim() || url, file_storage_path: url, file_type: 'link' },
    ])
    markDirty()
    closeModal()
  }

  async function handleImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setIsUploadingImage(true)
    setError(null)
    const fd = new FormData()
    fd.append('file', file)
    const res = await uploadLessonImage(lessonId, fd).catch(() => ({
      success: false as const,
      error: 'Failed to upload image.',
    }))
    setIsUploadingImage(false)
    if (!res.success) return setError(res.error)
    const img = document.createElement('img')
    img.src = res.url
    img.alt = file.name.replace(/\.[^.]+$/, '')
    insertNode(img, '<p><br></p>')
  }

  async function handleVideoFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    closeModal()
    setError(null)

    const signed = await getSignedVideoUploadUrl(lessonId, file.name)
    if ('error' in signed) return setError(signed.error)

    const controller = new AbortController()
    abortRef.current = controller
    setUpload({ kind: 'video', name: file.name, percent: 0 })
    const [outcome, duration] = await Promise.all([
      uploadWithProgress(
        signed.signedUrl,
        file,
        file.type || 'video/mp4',
        (percent) => setUpload((u) => (u ? { ...u, percent } : u)),
        controller.signal,
      ),
      readVideoDuration(file),
    ])
    abortRef.current = null
    setUpload(null)

    if (!outcome.ok) {
      if (!outcome.aborted) setError('Video upload failed. Try again.')
      return
    }
    setVideoUrl(signed.path)
    setDurationSeconds(duration)
    setLocalPreviewUrl(URL.createObjectURL(file))
    markDirty()
  }

  async function handleResourceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setMenu(null)
    setError(null)

    const signed = await getSignedResourceUploadUrl(lessonId, file.name, file.size)
    if ('error' in signed) return setError(signed.error)

    const controller = new AbortController()
    abortRef.current = controller
    setUpload({ kind: 'file', name: file.name, percent: 0 })
    const outcome = await uploadWithProgress(
      signed.signedUrl,
      file,
      file.type || 'application/octet-stream',
      (percent) => setUpload((u) => (u ? { ...u, percent } : u)),
      controller.signal,
    )
    abortRef.current = null
    setUpload(null)

    if (!outcome.ok) {
      if (!outcome.aborted) setError('File upload failed. Try again.')
      return
    }
    setResources((prev) => [
      ...prev,
      { title: file.name.slice(0, LESSON_PAGE_LIMITS.resourceTitle), file_storage_path: signed.path, file_type: 'file' },
    ])
    markDirty()
  }

  function removeVideo() {
    setVideoUrl('')
    setDurationSeconds(null)
    setLocalPreviewUrl(null)
    setMenu(null)
    markDirty()
  }

  function handleCancel() {
    if ((dirty || upload) && !window.confirm('Discard your changes to this page?')) return
    abortRef.current?.abort()
    onCancel()
  }

  async function handleSave() {
    if (upload || isUploadingImage) return
    setSaving(true)
    setError(null)
    const contentHtml = editorRef.current?.innerHTML ?? ''
    const res = await saveLessonPage(lessonId, {
      title,
      content_html: contentHtml,
      video_url: videoUrl,
      published,
      transcript: showTranscript ? transcript : '',
      duration_seconds: durationSeconds,
      resources: resources.map((r) => ({
        type: r.file_type === 'file' ? ('file' as const) : ('link' as const),
        title: r.title,
        url: r.file_storage_path,
      })),
    }).catch(() => ({ success: false as const, error: 'Failed to save lesson.' }))
    setSaving(false)
    if (!res.success) return setError(res.error)

    onSave({
      title: title.trim(),
      content_html: res.contentHtml,
      video_storage_path: videoUrl || null,
      published,
      transcript: showTranscript ? transcript.trim() || null : null,
      resources: res.resources,
      duration_seconds: durationSeconds,
    })
  }

  const parsedVideo = videoUrl ? parseVideoUrl(videoUrl) : null
  const uploadedPreview = localPreviewUrl ?? (videoUrl && videoUrl === initialVideoUrl ? signedVideoUrl : null)
  const busy = saving || Boolean(upload) || isUploadingImage

  return (
    <div className="relative rounded-card border border-border bg-surface p-5 shadow-card">
      <input type="file" ref={imageInputRef} accept="image/*" onChange={handleImageFile} className="hidden" />
      <input
        type="file"
        ref={videoInputRef}
        accept="video/mp4,video/quicktime,video/webm,video/x-m4v"
        onChange={handleVideoFile}
        className="hidden"
      />
      <input type="file" ref={fileInputRef} onChange={handleResourceFile} className="hidden" />

      <PageEditorToolbar onAction={handleToolbar} isUploadingImage={isUploadingImage} hasVideo={Boolean(videoUrl)} />

      <input
        type="text"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value)
          markDirty()
        }}
        maxLength={LESSON_PAGE_LIMITS.title}
        placeholder="Page title"
        aria-label="Page title"
        className="mb-4 w-full bg-transparent text-xl font-bold tracking-tight text-fg outline-none placeholder:text-fg-subtle"
      />

      {upload?.kind === 'video' ? (
        <UploadProgress name={upload.name} percent={upload.percent} onCancel={() => abortRef.current?.abort()} />
      ) : videoUrl ? (
        <div className="relative mb-5 aspect-video w-full overflow-hidden rounded-xl bg-black">
          {parsedVideo ? (
            <EmbeddedVideo video={parsedVideo} title={title} sizes="(min-width: 1024px) 65vw, 100vw" />
          ) : uploadedPreview ? (
            <video src={uploadedPreview} controls playsInline className="h-full w-full object-contain" />
          ) : (
            <div className="grid h-full place-items-center text-sm text-white/70">Uploaded video</div>
          )}

          <div className="absolute right-3 top-3 z-10">
            <button
              type="button"
              onClick={() => setMenu(menu === 'video' ? null : 'video')}
              aria-label="Video options"
              aria-expanded={menu === 'video'}
              className="grid size-8 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
            >
              <DotsIcon />
            </button>
            {menu === 'video' && (
              <Menu onClose={() => setMenu(null)} className="right-0 top-full mt-2">
                <MenuItem onClick={() => openModal('video', parsedVideo ? videoUrl : '')}>Replace video</MenuItem>
                {transcript.trim() && (
                  <MenuItem
                    onClick={() => {
                      void navigator.clipboard.writeText(transcript)
                      setMenu(null)
                    }}
                  >
                    Copy transcript
                  </MenuItem>
                )}
                <MenuItem danger onClick={removeVideo}>
                  Delete
                </MenuItem>
              </Menu>
            )}
          </div>

          {!parsedVideo && durationSeconds ? (
            <span className="absolute bottom-3 right-3 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
              {formatClock(durationSeconds)}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Page content"
        onInput={markDirty}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        className="lesson-prose min-h-40 outline-none"
      />

      {(resources.length > 0 || upload?.kind === 'file') && (
        <section className="mt-8 border-t border-border pt-5">
          <h4 className="text-sm font-bold text-fg">Resources</h4>
          <ul className="mt-3 space-y-2">
            {resources.map((res, i) => (
              <li
                key={`${res.file_storage_path}-${i}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-2/60 px-3 py-2 text-xs text-fg-muted"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <ResourceIcon type={res.file_type} />
                  <span className="truncate">{res.title}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResources((prev) => prev.filter((_, idx) => idx !== i))
                    markDirty()
                  }}
                  aria-label={`Remove ${res.title}`}
                  className="shrink-0 rounded px-1.5 text-fg-subtle hover:text-danger"
                >
                  ✕
                </button>
              </li>
            ))}
            {upload?.kind === 'file' && (
              <li className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-fg-subtle">
                Uploading {upload.name}… {upload.percent}%
              </li>
            )}
          </ul>
        </section>
      )}

      {showTranscript && (
        <section className="mt-8 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-fg">Transcript</h4>
            <button
              type="button"
              onClick={() => {
                setShowTranscript(false)
                markDirty()
              }}
              className="text-xs text-fg-subtle hover:text-danger"
            >
              Remove
            </button>
          </div>
          <textarea
            value={transcript}
            onChange={(e) => {
              setTranscript(e.target.value)
              markDirty()
            }}
            maxLength={LESSON_PAGE_LIMITS.transcript}
            placeholder="Paste the video transcript"
            rows={5}
            className="mt-3 w-full rounded-lg border border-border bg-surface-2 p-3 text-sm leading-relaxed text-fg outline-none placeholder:text-fg-subtle focus:border-accent"
          />
        </section>
      )}

      {error && <p className="mt-4 text-xs font-medium text-danger">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu(menu === 'add' ? null : 'add')}
            aria-expanded={menu === 'add'}
            className="flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            Add
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={`size-3.5 transition-transform ${menu === 'add' ? 'rotate-180' : ''}`} aria-hidden>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {menu === 'add' && (
            <Menu onClose={() => setMenu(null)} className="left-0 top-full mt-2">
              <MenuItem onClick={() => openModal('resource-link')}>Add resource link</MenuItem>
              <MenuItem
                onClick={() => {
                  setMenu(null)
                  fileInputRef.current?.click()
                }}
              >
                Add resource file
              </MenuItem>
              {!showTranscript && (
                <MenuItem
                  onClick={() => {
                    setShowTranscript(true)
                    setMenu(null)
                  }}
                >
                  Add transcript
                </MenuItem>
              )}
            </Menu>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            role="switch"
            aria-checked={published}
            onClick={() => {
              setPublished((p) => !p)
              markDirty()
            }}
            className="flex items-center gap-2 text-xs font-semibold"
          >
            <span className={published ? 'text-success' : 'text-fg-muted'}>
              {published ? 'Published' : 'Draft'}
            </span>
            <span
              className={`relative h-5 w-9 rounded-full transition-colors ${published ? 'bg-success' : 'bg-surface-3'}`}
              aria-hidden
            >
              <span
                className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${
                  published ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={handleCancel}
            className="text-xs font-bold uppercase tracking-wider text-fg-muted transition-colors hover:text-fg"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={busy || !title.trim()}
            className="rounded-lg bg-accent px-6 py-2 text-xs font-bold uppercase tracking-wider text-accent-fg transition-colors hover:bg-accent-hover disabled:bg-surface-2 disabled:text-fg-subtle"
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {modal === 'link' && (
        <EditorModal title="Add link" onConfirm={confirmLink} onCancel={closeModal} confirmDisabled={!fieldB.trim()} error={modalError}>
          <EditorField label="Label" value={fieldA} onChange={setFieldA} maxLength={120} autoFocus />
          <EditorField label="URL" type="url" value={fieldB} onChange={setFieldB} />
        </EditorModal>
      )}

      {modal === 'resource-link' && (
        <EditorModal
          title="Add link"
          onConfirm={confirmResourceLink}
          onCancel={closeModal}
          confirmDisabled={!fieldB.trim()}
          error={modalError}
        >
          <EditorField label="Label" value={fieldA} onChange={setFieldA} maxLength={RESOURCE_LABEL_MAX} autoFocus />
          <EditorField label="URL" type="url" value={fieldB} onChange={setFieldB} />
        </EditorModal>
      )}

      {modal === 'video' && (
        <EditorModal
          title={videoUrl ? 'Replace video' : 'Add video'}
          confirmLabel="Embed"
          onConfirm={confirmVideoLink}
          onCancel={closeModal}
          confirmDisabled={!fieldA.trim()}
          error={modalError}
        >
          <EditorField label="YouTube, Loom, Vimeo or Wistia link" type="url" value={fieldA} onChange={setFieldA} autoFocus />
          <p className="text-center text-xs text-fg-subtle">
            Or,{' '}
            <button type="button" onClick={() => videoInputRef.current?.click()} className="font-semibold text-link hover:underline">
              upload a video file
            </button>
          </p>
        </EditorModal>
      )}
    </div>
  )
}

function UploadProgress({ name, percent, onCancel }: { name: string; percent: number; onCancel: () => void }) {
  const circumference = 2 * Math.PI * 34
  return (
    <div className="relative mb-5 flex aspect-video w-full flex-col items-center justify-center rounded-xl bg-surface-2">
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel upload"
        className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-fg-muted hover:bg-surface-3 hover:text-fg"
      >
        ✕
      </button>
      <svg className="size-20 -rotate-90" viewBox="0 0 80 80" aria-hidden>
        <circle cx="40" cy="40" r="34" strokeWidth="4" fill="none" className="stroke-border-strong" />
        <circle
          cx="40"
          cy="40"
          r="34"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          className="stroke-accent transition-[stroke-dashoffset] duration-150"
        />
      </svg>
      <p className="mt-4 text-sm font-medium text-fg" role="status">
        Uploading file {percent}%
      </p>
      <p className="mt-1 max-w-[80%] truncate text-xs text-fg-subtle">{name}</p>
    </div>
  )
}
