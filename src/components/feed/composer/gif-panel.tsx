'use client'

import { useEffect, useState } from 'react'
import { searchGifs, type GifSearchResult } from '@/actions/gifs'

const SEARCH_DELAY_MS = 350

type GifPanelProps = {
  onPick: (id: string) => void
  /** Used while no GIPHY key is configured: pick a .gif file instead. */
  onUploadFile: () => void
}

/** GIPHY search (trending until you type), as in Skool's GIF button. */
export function GifPanel({ onPick, onUploadFile }: GifPanelProps) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<GifSearchResult | null>(null)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(
      () => {
        searchGifs(query)
          .catch((): GifSearchResult => ({ status: 'error', error: 'GIF search is unavailable right now.' }))
          .then((r) => {
            if (!cancelled) setResult(r)
          })
      },
      query ? SEARCH_DELAY_MS : 0,
    )
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  if (result?.status === 'not-configured') {
    return (
      <div className="p-4 text-sm">
        <p className="text-fg-muted">GIF search isn&apos;t set up yet. You can attach a GIF file instead.</p>
        <button
          type="button"
          onClick={onUploadFile}
          className="mt-3 h-9 rounded-lg border border-border px-3 font-semibold text-fg transition-colors hover:bg-surface-2"
        >
          Choose a GIF file
        </button>
      </div>
    )
  }

  return (
    <div className="flex h-96 flex-col">
      <input
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search GIPHY"
        aria-label="Search GIFs"
        className="m-2 h-9 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-2">
        {result === null && <p className="py-8 text-center text-sm text-fg-subtle">Loading…</p>}
        {result?.status === 'error' && <p className="py-8 text-center text-sm text-danger">{result.error}</p>}
        {result?.status === 'ok' && result.gifs.length === 0 && (
          <p className="py-8 text-center text-sm text-fg-subtle">No GIFs found.</p>
        )}
        {result?.status === 'ok' && (
          <ul className="columns-2 gap-2">
            {result.gifs.map((gif) => (
              <li key={gif.id} className="mb-2 break-inside-avoid">
                <button
                  type="button"
                  onClick={() => onPick(gif.id)}
                  aria-label={gif.title || 'GIF'}
                  className="block w-full overflow-hidden rounded-md bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {/* GIPHY preview, served by GIPHY as they require. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gif.previewUrl} alt="" width={gif.width} height={gif.height} loading="lazy" className="h-auto w-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="border-t border-border px-3 py-1.5 text-right text-[0.7rem] font-semibold uppercase tracking-wide text-fg-subtle">
        Powered by GIPHY
      </p>
    </div>
  )
}
