'use server'

import { requireMember } from '@/lib/guards'

export type GifResult = { id: string; previewUrl: string; width: number; height: number; title: string }

export type GifSearchResult =
  | { status: 'ok'; gifs: GifResult[] }
  | { status: 'not-configured' }
  | { status: 'error'; error: string }

const GIPHY_API = 'https://api.giphy.com/v1/gifs'
const PAGE_SIZE = 24
const QUERY_MAX = 50

type GiphyGif = {
  id: string
  title?: string
  images?: { fixed_width_small?: { url?: string; width?: string; height?: string } }
}

/**
 * Trending GIFs (empty query) or a search, from GIPHY. The API key stays on the
 * server; only members can search, and results are capped at PG-13.
 */
export async function searchGifs(query: string): Promise<GifSearchResult> {
  const ctx = await requireMember()
  if (!ctx.ok) return { status: 'error', error: ctx.error }

  const apiKey = process.env.GIPHY_API_KEY
  if (!apiKey) return { status: 'not-configured' }

  const q = query.trim().slice(0, QUERY_MAX)
  const params = new URLSearchParams({ api_key: apiKey, limit: String(PAGE_SIZE), rating: 'pg-13' })
  if (q) params.set('q', q)
  const url = `${GIPHY_API}/${q ? 'search' : 'trending'}?${params}`

  try {
    const res = await fetch(url, { next: { revalidate: q ? 3600 : 600 } })
    if (!res.ok) {
      console.error('[searchGifs] GIPHY responded', res.status)
      return { status: 'error', error: 'GIF search is unavailable right now.' }
    }
    const body = (await res.json()) as { data?: GiphyGif[] }
    const gifs = (body.data ?? []).flatMap((g): GifResult[] => {
      const preview = g.images?.fixed_width_small
      if (!g.id || !preview?.url) return []
      return [
        {
          id: g.id,
          previewUrl: preview.url,
          width: Number(preview.width) || 100,
          height: Number(preview.height) || 100,
          title: g.title ?? 'GIF',
        },
      ]
    })
    return { status: 'ok', gifs }
  } catch (err) {
    console.error('[searchGifs] request failed', err)
    return { status: 'error', error: 'GIF search is unavailable right now.' }
  }
}
