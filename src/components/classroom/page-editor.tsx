'use client'

import { useState, useRef, useEffect } from 'react'
import {
  saveLessonPage,
  uploadLessonImage,
  uploadLessonResourceFile,
  getSignedVideoUploadUrl,
} from '@/actions/lessons'
import { parseVideoUrl } from '@/lib/about-media'
import { EmbeddedVideo } from '@/components/video/embedded-video'
import { markdownToHtml, isHtml } from '@/lib/markdown'
import { uploadWithProgress } from '@/lib/video-upload'
import type { LessonResourceItem } from './course-player'

interface PageEditorProps {
  lessonId: string
  initialTitle: string
  initialContent: string
  initialVideoUrl?: string | null
  initialPublished?: boolean
  initialTranscript?: string | null
  initialResources?: LessonResourceItem[]
  initialDurationSeconds?: number | null
  onSave?: (updated: {
    title: string
    content_html: string
    video_url: string
    is_preview: boolean
    transcript?: string
    resources?: LessonResourceItem[]
  }) => void
  onCancel?: () => void
}

export function PageEditor({
  lessonId,
  initialTitle,
  initialContent,
  initialVideoUrl,
  initialPublished = true,
  initialTranscript = '',
  initialResources = [],
  initialDurationSeconds,
  onSave,
  onCancel,
}: PageEditorProps) {
  const [title, setTitle] = useState(initialTitle || 'The beginning of the course')
  const [videoUrl, setVideoUrl] = useState(initialVideoUrl || '')
  const [published, setPublished] = useState(initialPublished)
  const [transcript, setTranscript] = useState(initialTranscript || '')
  const [showTranscript, setShowTranscript] = useState(Boolean(initialTranscript && initialTranscript.trim()))
  const [resources, setResources] = useState<LessonResourceItem[]>(initialResources || [])
  const [durationSeconds, setDurationSeconds] = useState<number | null>(initialDurationSeconds || 53)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Modals & popovers
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [linkLabel, setLinkLabel] = useState('')
  const [linkHref, setLinkHref] = useState('')

  const [showVideoModal, setShowVideoModal] = useState(false)
  const [videoInput, setVideoInput] = useState(videoUrl)

  const [showResourceLinkModal, setShowResourceLinkModal] = useState(false)
  const [resourceLinkLabel, setResourceLinkLabel] = useState('')
  const [resourceLinkUrl, setResourceLinkUrl] = useState('')

  const [showAddMenu, setShowAddMenu] = useState(false)
  const [videoMenuOpen, setVideoMenuOpen] = useState(false)

  // Upload States
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [isUploadingVideo, setIsUploadingVideo] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [isUploadingResource, setIsUploadingResource] = useState(false)

  const editorRef = useRef<HTMLDivElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)
  const resourceFileInputRef = useRef<HTMLInputElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const savedSelectionRef = useRef<Range | null>(null)

  // Populate editor with initial HTML
  useEffect(() => {
    if (editorRef.current) {
      const html = isHtml(initialContent) ? initialContent : markdownToHtml(initialContent)
      editorRef.current.innerHTML = html || '<p><br></p>'
    }
  }, [initialContent])

  function saveCurrentSelection() {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0) {
      savedSelectionRef.current = sel.getRangeAt(0).cloneRange()
    }
  }

  function restoreSelection() {
    const sel = window.getSelection()
    if (sel && savedSelectionRef.current) {
      sel.removeAllRanges()
      sel.addRange(savedSelectionRef.current)
    }
  }

  function executeCommand(cmd: string, val: string | undefined = undefined) {
    editorRef.current?.focus()
    document.execCommand(cmd, false, val)
  }

  function handleHeading(tag: 'h1' | 'h2' | 'h3' | 'h4') {
    editorRef.current?.focus()
    document.execCommand('formatBlock', false, `<${tag}>`)
  }

  function handleInlineCode() {
    editorRef.current?.focus()
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) return
    const text = sel.toString()
    document.execCommand(
      'insertHTML',
      false,
      `<code class="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-accent">${text}</code>`,
    )
  }

  function handleCodeBlock() {
    editorRef.current?.focus()
    document.execCommand(
      'insertHTML',
      false,
      `<pre class="my-3 rounded-lg border border-border bg-black/80 p-3 font-mono text-xs text-white"><code>// Code here</code></pre><p><br></p>`,
    )
  }

  function handleBlockquote() {
    editorRef.current?.focus()
    document.execCommand('formatBlock', false, '<blockquote>')
  }

  function openLinkModal() {
    saveCurrentSelection()
    const sel = window.getSelection()
    const selectedText = sel ? sel.toString().trim() : ''
    setLinkLabel(selectedText || '')
    setLinkHref('')
    setShowLinkModal(true)
  }

  function handleInsertLink() {
    if (!linkHref.trim()) return
    const label = linkLabel.trim() || linkHref.trim()
    restoreSelection()
    editorRef.current?.focus()
    const linkHtml = `<a href="${linkHref.trim()}" target="_blank" rel="noopener noreferrer" draggable="true" class="cursor-grab font-medium text-blue-400 underline hover:text-blue-300 inline-block">${label}</a>&nbsp;`
    document.execCommand('insertHTML', false, linkHtml)
    setShowLinkModal(false)
    setLinkLabel('')
    setLinkHref('')
  }

  // Handle direct image file upload
  async function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setIsUploadingImage(true)
    setError(null)

    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await uploadLessonImage(lessonId, fd)
      if (!res.success) {
        setError(res.error)
        return
      }

      restoreSelection()
      editorRef.current?.focus()
      const imgHtml = `<p><img src="${res.url}" alt="${file.name}" draggable="true" class="my-4 max-h-[500px] w-auto rounded-lg object-contain shadow-sm cursor-grab" /></p><p><br></p>`
      document.execCommand('insertHTML', false, imgHtml)
    } catch {
      setError('Failed to upload image.')
    } finally {
      setIsUploadingImage(false)
    }
  }

  // Handle video upload with cancelable progress
  async function handleVideoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setIsUploadingVideo(true)
    setUploadProgress(0)
    setError(null)

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      // 1. Get signed upload URL
      const signedRes = await getSignedVideoUploadUrl(lessonId, file.name)
      if ('error' in signedRes) {
        setError(signedRes.error)
        setIsUploadingVideo(false)
        return
      }

      // 2. Upload with progress
      const outcome = await uploadWithProgress(
        signedRes.signedUrl,
        file,
        file.type || 'video/mp4',
        (pct) => setUploadProgress(pct),
        controller.signal,
      )

      if (!outcome.ok) {
        if (!outcome.aborted) {
          setError(outcome.error)
        }
        setIsUploadingVideo(false)
        return
      }

      // 3. Save uploaded path
      setVideoUrl(signedRes.path)
      setDurationSeconds(53) // Default estimate or detected duration
    } catch {
      setError('Video upload failed.')
    } finally {
      setIsUploadingVideo(false)
      abortControllerRef.current = null
    }
  }

  function handleCancelVideoUpload() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setIsUploadingVideo(false)
    setUploadProgress(0)
  }

  function handleSaveVideoEmbed() {
    setVideoUrl(videoInput.trim())
    setShowVideoModal(false)
  }

  // Resource handling
  function handleAddResourceLink() {
    if (!resourceLinkUrl.trim()) return
    const titleText = resourceLinkLabel.trim() || resourceLinkUrl.trim()
    setResources((prev) => [
      ...prev,
      {
        id: `link-${Date.now()}`,
        title: titleText,
        file_storage_path: resourceLinkUrl.trim(),
        file_type: 'link',
      },
    ])
    setShowResourceLinkModal(false)
    setResourceLinkLabel('')
    setResourceLinkUrl('')
  }

  async function handleResourceFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setIsUploadingResource(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await uploadLessonResourceFile(lessonId, fd)
      if (!res.success) {
        setError(res.error)
        return
      }

      setResources((prev) => [
        ...prev,
        {
          id: `file-${Date.now()}`,
          title: res.fileName,
          file_storage_path: res.url,
          file_type: 'file',
        },
      ])
    } catch {
      setError('Failed to upload resource file.')
    } finally {
      setIsUploadingResource(false)
    }
  }

  function handleRemoveResource(index: number) {
    setResources((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSave() {
    setSaving(true)
    setError(null)

    const contentHtml = editorRef.current?.innerHTML || ''

    const res = await saveLessonPage(lessonId, {
      title,
      content_html: contentHtml,
      video_url: videoUrl,
      is_preview: published,
      transcript: showTranscript ? transcript : undefined,
      resources: resources.map((r) => ({
        title: r.title,
        url: r.file_storage_path,
        type: r.file_type as 'link' | 'file',
      })),
    })

    setSaving(false)
    if (!res.success) {
      setError(res.error)
      return
    }

    onSave?.({
      title,
      content_html: contentHtml,
      video_url: videoUrl,
      is_preview: published,
      transcript: showTranscript ? transcript : undefined,
      resources,
    })
  }

  const parsedVideo = videoUrl ? parseVideoUrl(videoUrl) : null

  return (
    <div className="relative rounded-card border border-border bg-[#18181B] p-5 shadow-card text-fg">
      {/* Hidden file inputs */}
      <input
        type="file"
        ref={imageInputRef}
        accept="image/*"
        onChange={handleImageFileChange}
        className="hidden"
      />
      <input
        type="file"
        ref={videoInputRef}
        accept="video/mp4,video/quicktime,video/webm"
        onChange={handleVideoFileChange}
        className="hidden"
      />
      <input
        type="file"
        ref={resourceFileInputRef}
        onChange={handleResourceFileChange}
        className="hidden"
      />

      {/* Top WYSIWYG Formatting Toolbar matching Screenshots 2 & 3 */}
      <div className="sticky top-0 z-20 mb-5 flex flex-wrap items-center gap-1 rounded-lg border border-border/80 bg-[#212124] px-2 py-1.5 text-xs text-fg-muted shadow-xs">
        {/* Headings */}
        <button
          type="button"
          onClick={() => handleHeading('h1')}
          className="rounded px-2 py-1 font-bold text-fg hover:bg-surface-2"
          title="Heading 1"
        >
          H1
        </button>
        <button
          type="button"
          onClick={() => handleHeading('h2')}
          className="rounded px-2 py-1 font-bold text-fg hover:bg-surface-2"
          title="Heading 2"
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => handleHeading('h3')}
          className="rounded px-2 py-1 font-bold text-fg hover:bg-surface-2"
          title="Heading 3"
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => handleHeading('h4')}
          className="rounded px-2 py-1 font-bold text-fg hover:bg-surface-2"
          title="Heading 4"
        >
          H4
        </button>

        <span className="mx-1 h-4 w-px bg-border/80" />

        {/* Inline styles */}
        <button
          type="button"
          onClick={() => executeCommand('bold')}
          className="rounded px-2 py-1 font-bold hover:bg-surface-2 hover:text-fg"
          title="Bold"
        >
          B
        </button>
        <button
          type="button"
          onClick={() => executeCommand('italic')}
          className="rounded px-2 py-1 italic hover:bg-surface-2 hover:text-fg"
          title="Italics"
        >
          I
        </button>
        <button
          type="button"
          onClick={() => executeCommand('strikeThrough')}
          className="rounded px-2 py-1 line-through hover:bg-surface-2 hover:text-fg"
          title="Strikethrough"
        >
          S
        </button>
        <button
          type="button"
          onClick={handleInlineCode}
          className="rounded px-2 py-1 font-mono hover:bg-surface-2 hover:text-fg"
          title="Inline code"
        >
          &lt;&gt;
        </button>

        <span className="mx-1 h-4 w-px bg-border/80" />

        {/* Lists & Quotes */}
        <button
          type="button"
          onClick={() => executeCommand('insertUnorderedList')}
          className="rounded px-2 py-1 hover:bg-surface-2 hover:text-fg"
          title="Bullet list"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
            <path d="M4 6h2v2H4zm0 5h2v2H4zm0 5h2v2H4zm4-5h12v2H8zm0-5h12v2H8zm0 10h12v2H8z" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => executeCommand('insertOrderedList')}
          className="rounded px-2 py-1 font-mono hover:bg-surface-2 hover:text-fg"
          title="Numbered list"
        >
          1.
        </button>
        <button
          type="button"
          onClick={handleBlockquote}
          className="rounded px-2 py-1 font-serif text-sm hover:bg-surface-2 hover:text-fg"
          title="Block quote"
        >
          ”
        </button>
        <button
          type="button"
          onClick={handleCodeBlock}
          className="rounded px-2 py-1 font-mono hover:bg-surface-2 hover:text-fg"
          title="Code block"
        >
          [&gt;_]
        </button>

        <span className="mx-1 h-4 w-px bg-border/80" />

        {/* Insert Image from file */}
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          disabled={isUploadingImage}
          className="flex items-center gap-1 rounded px-2 py-1 hover:bg-surface-2 hover:text-fg"
          title="Upload image file"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          {isUploadingImage && <span className="text-[10px]">Uploading...</span>}
        </button>

        {/* Insert Draggable Link */}
        <button
          type="button"
          onClick={openLinkModal}
          className="rounded px-2 py-1 hover:bg-surface-2 hover:text-fg"
          title="Insert draggable link"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
        </button>

        {/* Horizontal Rule */}
        <button
          type="button"
          onClick={() => executeCommand('insertHorizontalRule')}
          className="rounded px-2 py-1 hover:bg-surface-2 hover:text-fg font-bold"
          title="Divider"
        >
          —
        </button>

        {/* Video button */}
        <button
          type="button"
          onClick={() => setShowVideoModal(true)}
          className={`flex items-center gap-1 rounded px-2 py-1 font-medium transition-colors ${
            videoUrl ? 'bg-[#FDE047]/15 text-[#FDE047]' : 'hover:bg-surface-2 hover:text-fg'
          }`}
          title="Video (Upload file or embed YouTube/Loom)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-4 text-red-500">
            <path d="M21.58 7.19a2.5 2.5 0 0 0-1.76-1.77C18.26 5 12 5 12 5s-6.26 0-7.82.42A2.5 2.5 0 0 0 2.42 7.19C2 8.75 2 12 2 12s0 3.25.42 4.81a2.5 2.5 0 0 0 1.76 1.77C5.74 19 12 19 12 19s6.26 0 7.82-.42a2.5 2.5 0 0 0 1.76-1.77C22 15.25 22 12 22 12s0-3.25-.42-4.81zM10 15V9l5.2 3-5.2 3z" />
          </svg>
        </button>
      </div>

      {/* Title Input */}
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="The beginning of the course"
        className="mb-5 w-full bg-transparent text-2xl font-bold tracking-tight text-fg outline-none placeholder:text-fg-subtle"
      />

      {/* Video Section: Upload State (Screenshot 2) or Attached State (Screenshot 3) */}
      {isUploadingVideo ? (
        <div className="relative mb-6 flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-[#262626] p-6 text-center shadow-lg">
          {/* Top-Right Cancel X Button */}
          <button
            type="button"
            onClick={handleCancelVideoUpload}
            aria-label="Cancel upload"
            className="absolute right-4 top-4 grid size-8 place-items-center rounded-full bg-black/50 text-white hover:bg-black/75 transition-colors"
          >
            ✕
          </button>

          {/* Centered Circular Progress Ring matching Screenshot 2 */}
          <div className="relative flex items-center justify-center">
            <svg className="size-20 -rotate-90">
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="4"
                className="text-white/10"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r="34"
                stroke="currentColor"
                strokeWidth="4"
                strokeDasharray={213}
                strokeDashoffset={213 - (213 * uploadProgress) / 100}
                strokeLinecap="round"
                className="text-[#60A5FA] transition-all duration-150"
                fill="none"
              />
            </svg>
          </div>
          <span className="mt-4 text-sm font-medium text-white/90">
            Uploading file {uploadProgress}%
          </span>
        </div>
      ) : videoUrl ? (
        <div className="relative mb-6 aspect-video w-full overflow-hidden rounded-2xl border border-border/60 bg-black shadow-lg">
          {/* Video Preview */}
          {parsedVideo ? (
            <EmbeddedVideo video={parsedVideo} title={title} sizes="(min-width: 1024px) 65vw, 100vw" priority />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-900 to-black">
              {/* Center Play Button Overlay */}
              <button
                type="button"
                className="grid size-14 place-items-center rounded-xl bg-black/70 text-white backdrop-blur-xs transition-transform hover:scale-105"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="ml-1 size-7">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
            </div>
          )}

          {/* Top Right 3-dot Button & Dropdown matching Screenshot 3 */}
          <div className="absolute right-4 top-4 z-30">
            <button
              type="button"
              onClick={() => setVideoMenuOpen((prev) => !prev)}
              aria-label="Video options"
              className="grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-xs transition-colors hover:bg-black/80"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="size-4">
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="19" cy="12" r="2" />
              </svg>
            </button>

            {videoMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setVideoMenuOpen(false)}
                />
                <div
                  className="absolute right-0 top-full mt-2 w-44 rounded-xl border border-border bg-[#222225] p-1.5 shadow-2xl text-xs z-50 divide-y divide-border/40"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="py-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setVideoMenuOpen(false)
                        videoInputRef.current?.click()
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      Edit thumbnail
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoMenuOpen(false)
                        if (transcript) navigator.clipboard.writeText(transcript)
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      Copy transcript
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoMenuOpen(false)
                        window.open(videoUrl, '_blank')
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    >
                      Download
                    </button>
                  </div>
                  <div className="py-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setVideoMenuOpen(false)
                        setVideoUrl('')
                      }}
                      className="w-full rounded px-3 py-2 text-left font-medium text-danger hover:bg-danger/10"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bottom Right Duration Badge matching Screenshot 3 */}
          <span className="absolute bottom-3 right-4 rounded bg-black/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-white backdrop-blur-xs">
            {durationSeconds ? `${Math.floor(durationSeconds / 60)}:${String(durationSeconds % 60).padStart(2, '0')}` : '0:53'}
          </span>
        </div>
      ) : null}

      {/* True WYSIWYG Content Editable Container */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onKeyUp={saveCurrentSelection}
        onMouseUp={saveCurrentSelection}
        className="prose prose-invert prose-sm min-h-[14rem] max-w-none rounded-lg bg-transparent px-1 py-2 text-fg outline-none focus:ring-0 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-fg [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-fg [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-fg [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-fg [&_p]:leading-relaxed [&_p]:text-fg-muted [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-4 [&_blockquote]:border-[#FDE047] [&_blockquote]:pl-3 [&_blockquote]:italic [&_a]:text-blue-400 [&_a]:underline [&_img]:rounded-lg"
      />

      {/* Resources Section matching Screenshot 4 */}
      {resources.length > 0 && (
        <div className="mt-8 border-t border-border pt-5">
          <h4 className="text-sm font-bold text-fg">Resources</h4>
          <div className="mt-3 space-y-2">
            {resources.map((res, i) => (
              <div
                key={res.id || i}
                className="group flex items-center justify-between rounded-lg border border-border/80 bg-[#212124] px-3 py-2 text-xs text-fg-muted transition-colors hover:border-accent hover:text-fg"
              >
                <div className="flex items-center gap-2.5 truncate">
                  {res.file_type === 'file' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0 text-fg-subtle">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                  )}
                  <span className="truncate">{res.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveResource(i)}
                  className="text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:text-danger"
                  title="Remove resource"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transcript Section matching Screenshot 4 */}
      {showTranscript && (
        <div className="mt-8 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-fg">Transcript</h4>
            <button
              type="button"
              onClick={() => setShowTranscript(false)}
              className="text-xs text-fg-subtle hover:text-danger"
            >
              Hide
            </button>
          </div>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="this is how the transcript section should look like"
            rows={4}
            className="mt-3 w-full rounded-lg border border-border bg-[#212124] p-3 text-xs leading-relaxed text-fg outline-none focus:border-link"
          />
        </div>
      )}

      {error && <p className="mt-4 text-xs font-medium text-danger">{error}</p>}

      {/* Bottom Action Bar matching Screenshot 4 */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4">
        {/* ADD dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAddMenu((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-[#212124] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            ADD {showAddMenu ? '∧' : '∨'}
          </button>

          {showAddMenu && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowAddMenu(false)}
              />
              <div className="absolute bottom-full left-0 mb-2 w-48 rounded-xl border border-border bg-[#222225] p-1.5 shadow-2xl text-xs z-40">
                <button
                  type="button"
                  onClick={() => {
                    setShowResourceLinkModal(true)
                    setShowAddMenu(false)
                  }}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  Add resource link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false)
                    resourceFileInputRef.current?.click()
                  }}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  Add resource file
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTranscript(true)
                    setShowAddMenu(false)
                  }}
                  className="w-full rounded px-3 py-2 text-left font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                >
                  Add transcript
                </button>
              </div>
            </>
          )}
        </div>

        {/* Right controls matching Screenshot 4 */}
        <div className="flex items-center gap-5">
          {/* Published Toggle Switch (Green) */}
          <label className="flex items-center gap-2 cursor-pointer text-xs font-medium">
            <span className={published ? 'text-success font-semibold' : 'text-fg-muted'}>
              Published
            </span>
            <div
              onClick={() => setPublished(!published)}
              className={`relative h-5 w-9 cursor-pointer rounded-full transition-colors ${
                published ? 'bg-[#10B981]' : 'bg-surface-2'
              }`}
            >
              <div
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                  published ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </div>
          </label>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-bold uppercase tracking-wider text-fg-muted transition-colors hover:text-fg"
            >
              Cancel
            </button>
          )}

          {/* Solid Yellow SAVE pill matching Screenshot 4 */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#FDE047] px-6 py-2 text-xs font-bold uppercase tracking-wider text-neutral-950 transition-opacity hover:opacity-90 disabled:opacity-50 shadow-sm"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      {/* Draggable Link Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-card border border-border bg-[#222225] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-fg">Insert link</h3>
            <p className="mt-1 text-xs text-fg-muted">
              Add a link that can be dragged and placed anywhere in your lesson.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-fg-subtle">Label</label>
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value.slice(0, 40))}
                  placeholder="Link label"
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-link"
                />
              </div>
              <div>
                <label className="text-xs text-fg-subtle">URL</label>
                <input
                  type="url"
                  value={linkHref}
                  onChange={(e) => setLinkHref(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-link"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-3 py-1.5 text-fg-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertLink}
                className="rounded-lg bg-[#FDE047] px-4 py-1.5 text-neutral-950 font-bold hover:opacity-90"
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Modal (Embed link or Upload file) */}
      {showVideoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-card border border-border bg-[#222225] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-fg">Attach video</h3>
            <p className="mt-1 text-xs text-fg-muted">
              Upload a video file directly or paste a link from YouTube, Loom, Vimeo, or Wistia.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-xs text-fg-subtle">Embed Video URL</label>
                <input
                  type="url"
                  value={videoInput}
                  onChange={(e) => setVideoInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-link"
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-border/60" />
                <span className="text-[11px] font-semibold uppercase text-fg-subtle">OR</span>
                <span className="h-px flex-1 bg-border/60" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowVideoModal(false)
                  videoInputRef.current?.click()
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface py-2.5 text-xs font-semibold text-fg transition-colors hover:border-accent hover:bg-surface-2"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-4">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Upload video file from computer
              </button>
            </div>

            <div className="mt-5 flex justify-end gap-2 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                className="px-3 py-1.5 text-fg-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveVideoEmbed}
                className="rounded-lg bg-[#FDE047] px-4 py-1.5 text-neutral-950 font-bold hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Resource Link Modal */}
      {showResourceLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-card border border-border bg-[#222225] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-fg">Add resource link</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-fg-subtle">Title</label>
                <input
                  type="text"
                  value={resourceLinkLabel}
                  onChange={(e) => setResourceLinkLabel(e.target.value)}
                  placeholder="e.g. yt resources"
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-link"
                />
              </div>
              <div>
                <label className="text-xs text-fg-subtle">URL</label>
                <input
                  type="url"
                  value={resourceLinkUrl}
                  onChange={(e) => setResourceLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-link"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs font-bold uppercase tracking-wider">
              <button
                type="button"
                onClick={() => setShowResourceLinkModal(false)}
                className="px-3 py-1.5 text-fg-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddResourceLink}
                className="rounded-lg bg-[#FDE047] px-4 py-1.5 text-neutral-950 font-bold hover:opacity-90"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
