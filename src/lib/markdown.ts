/**
 * Fast, lightweight, zero-dependency Markdown to HTML parser and sanitizer.
 * Tailored for Skool-style course lesson formatting:
 * - Headings (H1–H4)
 * - Text styling (bold, italic, strikethrough, inline code)
 * - Lists (bulleted, numbered)
 * - Blockquotes
 * - Code blocks
 * - Images and links
 * - Horizontal rules
 */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim()
  if (/^javascript:/i.test(trimmed) || /^vbscript:/i.test(trimmed) || /^data:text\/html/i.test(trimmed)) {
    return '#'
  }
  return trimmed
}

export function parseInlineMarkdown(text: string): string {
  let out = escapeHtml(text)

  // Images: ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_match, alt, url) => {
    return `<img src="${escapeHtml(sanitizeUrl(url))}" alt="${alt}" class="my-4 max-h-[500px] w-auto rounded-lg object-contain shadow-sm" />`
  })

  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, url) => {
    return `<a href="${escapeHtml(sanitizeUrl(url))}" target="_blank" rel="noopener noreferrer" class="font-medium text-link underline transition-colors hover:text-link-hover">${label}</a>`
  })

  // Inline code: `code`
  out = out.replace(/`([^`]+)`/g, (_match, code) => {
    return `<code class="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-accent">${code}</code>`
  })

  // Bold: **text**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

  // Strikethrough: ~~text~~
  out = out.replace(/~~([^~]+)~~/g, '<del class="line-through text-fg-subtle">$1</del>')

  // Italic: *text* or _text_
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>')
  out = out.replace(/_([^_]+)_/g, '<em>$1</em>')

  return out
}

export function isHtml(text: string): boolean {
  if (!text) return false
  return /<\s*(p|h[1-6]|ul|ol|li|blockquote|pre|div|a|img|hr|br|strong|em|del|table)\b/i.test(text)
}

export function sanitizeHtml(html: string): string {
  if (!html) return ''
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/\son\w+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*["']javascript:[^"']*["']/gi, 'href="#"')
}

export function markdownToHtml(md: string): string {
  if (!md || !md.trim()) return ''
  if (isHtml(md)) {
    return sanitizeHtml(md)
  }

  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const htmlParts: string[] = []

  let inCodeBlock = false
  let codeBlockLang = ''
  let codeBlockLines: string[] = []

  let inList: 'ul' | 'ol' | null = null

  function closeList() {
    if (inList) {
      htmlParts.push(inList === 'ul' ? '</ul>' : '</ol>')
      inList = null
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    // Code block toggle: ```lang
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        // closing code block
        closeList()
        const codeContent = escapeHtml(codeBlockLines.join('\n'))
        htmlParts.push(
          `<pre class="my-4 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs text-fg"><code>${codeContent}</code></pre>`,
        )
        inCodeBlock = false
        codeBlockLines = []
        codeBlockLang = ''
      } else {
        closeList()
        inCodeBlock = true
        codeBlockLang = trimmed.slice(3).trim()
        codeBlockLines = []
      }
      continue
    }

    if (inCodeBlock) {
      codeBlockLines.push(rawLine)
      continue
    }

    // Empty lines
    if (!trimmed) {
      closeList()
      continue
    }

    // Horizontal Rule: --- or ***
    if (/^(\-{3,}|\*{3,})$/.test(trimmed)) {
      closeList()
      htmlParts.push('<hr class="my-6 border-border" />')
      continue
    }

    // Headings: H1 - H4
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/)
    if (headingMatch) {
      closeList()
      const level = headingMatch[1].length
      const title = parseInlineMarkdown(headingMatch[2])
      const sizeClass =
        level === 1
          ? 'text-2xl font-bold tracking-tight text-fg mt-6 mb-3'
          : level === 2
            ? 'text-xl font-bold tracking-tight text-fg mt-5 mb-2'
            : level === 3
              ? 'text-lg font-semibold text-fg mt-4 mb-2'
              : 'text-base font-semibold text-fg mt-3 mb-1.5'

      htmlParts.push(`<h${level} class="${sizeClass}">${title}</h${level}>`)
      continue
    }

    // Blockquote: > text
    if (trimmed.startsWith('>')) {
      closeList()
      const quoteText = parseInlineMarkdown(trimmed.replace(/^>\s*/, ''))
      htmlParts.push(
        `<blockquote class="my-3 border-l-4 border-accent pl-3 italic text-fg-muted">${quoteText}</blockquote>`,
      )
      continue
    }

    // Bullet List: - item or * item
    const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/)
    if (bulletMatch) {
      if (inList !== 'ul') {
        closeList()
        inList = 'ul'
        htmlParts.push('<ul class="my-3 list-disc space-y-1.5 pl-5 text-sm text-fg-muted">')
      }
      htmlParts.push(`<li>${parseInlineMarkdown(bulletMatch[1])}</li>`)
      continue
    }

    // Numbered List: 1. item
    const numberedMatch = trimmed.match(/^\d+\.\s+(.+)$/)
    if (numberedMatch) {
      if (inList !== 'ol') {
        closeList()
        inList = 'ol'
        htmlParts.push('<ol class="my-3 list-decimal space-y-1.5 pl-5 text-sm text-fg-muted">')
      }
      htmlParts.push(`<li>${parseInlineMarkdown(numberedMatch[1])}</li>`)
      continue
    }

    // Regular paragraph
    closeList()
    htmlParts.push(`<p class="my-2.5 text-sm leading-relaxed text-fg-muted">${parseInlineMarkdown(trimmed)}</p>`)
  }

  closeList()

  if (inCodeBlock) {
    const codeContent = escapeHtml(codeBlockLines.join('\n'))
    htmlParts.push(
      `<pre class="my-4 overflow-x-auto rounded-lg border border-border bg-surface-2 p-3 font-mono text-xs text-fg"><code>${codeContent}</code></pre>`,
    )
  }

  return htmlParts.join('\n')
}
