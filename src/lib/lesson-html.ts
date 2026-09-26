import sanitizeHtml from 'sanitize-html'
import { markdownToHtml } from '@/lib/markdown'

/**
 * Classroom page bodies are HTML written by community admins and rendered for
 * every member, so they go through this allowlist on save AND on read. Only the
 * tags the page editor produces survive; class/style are dropped because the
 * `.lesson-prose` stylesheet owns the look (and works in both themes).
 */
const LESSON_HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'br', 'div', 'span',
    'h1', 'h2', 'h3', 'h4',
    'strong', 'b', 'em', 'i', 's', 'del', 'strike', 'u',
    'code', 'pre', 'blockquote',
    'ul', 'ol', 'li',
    'a', 'img', 'hr',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
  },
}

export function sanitizeLessonHtml(html: string): string {
  if (!html) return ''
  return sanitizeHtml(html, LESSON_HTML_OPTIONS).trim()
}

/** Stored page content (HTML, or markdown from older pages) → safe HTML. */
export function lessonBodyHtml(content: string | null | undefined): string {
  if (!content || !content.trim()) return ''
  return sanitizeLessonHtml(markdownToHtml(content))
}
