import type { MetadataRoute } from 'next'
import { appUrl } from '@/lib/app-url'

/**
 * Login-gated app areas. Anchored (`$` or trailing `/`) so a community slug that
 * merely starts with one of these words (e.g. /chat-hub, /uber) stays crawlable.
 * Auth pages aren't listed: they carry `noindex`, which crawlers must be able
 * to fetch to see.
 */
const PRIVATE_PATHS = [
  '/api/',
  '/auth/',
  '/dashboard$',
  '/dashboard/',
  '/settings$',
  '/settings/',
  '/admin$',
  '/admin/',
  '/learn$',
  '/learn/',
  '/chat$',
  '/chat/',
  '/u/',
  '/*/classroom/*/edit',
]

/**
 * AI search and answer engines we want citing Flag Skool. A crawler that
 * matches its own group ignores `*`, so each gets the same private-path rules.
 */
const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'meta-externalagent',
]

export default function robots(): MetadataRoute.Robots {
  const base = appUrl()
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      { userAgent: AI_CRAWLERS, allow: '/', disallow: PRIVATE_PATHS },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
