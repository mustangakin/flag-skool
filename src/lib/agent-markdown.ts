import sanitizeHtml from 'sanitize-html'
import { markdownToHtml } from '@/lib/markdown'

/**
 * Render a Co-Host answer (model output, so untrusted) to safe HTML. Raw HTML
 * in the answer is dropped, markdown is rendered, then a strict allowlist
 * runs: no images (tracking pixels), no headings, links only to pages on this
 * site. Server-side only.
 */
const AGENT_HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ['p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'ul', 'ol', 'li', 'blockquote', 'a'],
  allowedAttributes: { a: ['href'] },
  allowedSchemes: [],
  allowProtocolRelative: false,
  transformTags: {
    // Only links into this site survive. An off-site link in an AI bubble reads
    // as an endorsement (and is the phishing path a planted post would use),
    // so it's unwrapped to its plain text.
    a: (tagName, attribs): sanitizeHtml.Tag => {
      const href = attribs.href ?? ''
      const internal = href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/\\')
      return internal ? { tagName, attribs: { href } } : { tagName: 'span', attribs: {} }
    },
  },
}

const HTML_TAG = /<\/?[a-z][^>]*>/gi

export function renderAgentMarkdown(md: string): string {
  // Drop raw tags (and script/style bodies) so markdownToHtml only ever sees markdown.
  const text = md.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(HTML_TAG, '')
  return sanitizeHtml(markdownToHtml(text), AGENT_HTML_OPTIONS).trim()
}
