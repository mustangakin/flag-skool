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
      <div className="w-72 p-4 text-sm">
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
    <div className="flex w-72 flex-col p-3">
      <label className="relative block">
        <span className="sr-only">Search GIFs</span>
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden>
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth={2} />
          <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
        </svg>
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="h-10 w-full rounded-lg border border-border-strong bg-surface pl-9 pr-3 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
        />
      </label>

      <div className="mt-3 h-64 overflow-y-auto overscroll-contain">
        {result === null && <p className="py-10 text-center text-sm text-fg-subtle">Loading…</p>}
        {result?.status === 'error' && <p className="py-10 text-center text-sm text-danger">{result.error}</p>}
        {result?.status === 'ok' && result.gifs.length === 0 && (
          <p className="py-10 text-center text-sm text-fg-subtle">No GIFs found.</p>
        )}
        {result?.status === 'ok' && result.gifs.length > 0 && (
          <ul className="grid grid-cols-2 gap-2">
            {result.gifs.map((gif) => (
              <li key={gif.id}>
                <button
                  type="button"
                  onClick={() => onPick(gif.id)}
                  aria-label={gif.title || 'GIF'}
                  className="block aspect-[3/2] w-full overflow-hidden rounded-md bg-surface-2 transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {/* GIPHY preview, served by GIPHY as they require. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={gif.previewUrl} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-3 text-[0.6rem] font-semibold uppercase tracking-wide text-fg-subtle">
        Powered by <span className="text-[0.8rem] font-black tracking-normal text-fg">GIPHY</span>
      </p>
    </div>
  )
}
