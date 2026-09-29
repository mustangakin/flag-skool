import { describe, it, expect } from 'vitest'
import { parseInlineMarkdown, markdownToHtml } from '../markdown'

describe('parseInlineMarkdown', () => {
  it('parses bold, italic, and strikethrough', () => {
    const input = 'This is **bold**, *italic*, and ~~strikethrough~~.'
    const output = parseInlineMarkdown(input)
    expect(output).toContain('<strong>bold</strong>')
    expect(output).toContain('<em>italic</em>')
    expect(output).toContain('<del class="line-through text-fg-subtle">strikethrough</del>')
  })

  it('parses inline code', () => {
    const input = 'Use `console.log()` here.'
    const output = parseInlineMarkdown(input)
    expect(output).toContain('<code class="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-accent">console.log()</code>')
  })

  it('parses links and sanitizes malicious protocols', () => {
    const safeLink = '[Google](https://google.com)'
    expect(parseInlineMarkdown(safeLink)).toContain('href="https://google.com"')

    const badLink = '[Evil](javascript:alert(1))'
    expect(parseInlineMarkdown(badLink)).toContain('href="#"')
  })

  it('parses images', () => {
    const img = '![Photo](https://example.com/photo.jpg)'
    expect(parseInlineMarkdown(img)).toContain('<img src="https://example.com/photo.jpg" alt="Photo"')
  })
})

describe('markdownToHtml', () => {
  it('parses headings H1 through H4', () => {
    const md = '# Title 1\n## Title 2\n### Title 3\n#### Title 4'
    const html = markdownToHtml(md)
    expect(html).toContain('<h1')
    expect(html).toContain('Title 1</h1>')
    expect(html).toContain('<h2')
    expect(html).toContain('Title 2</h2>')
    expect(html).toContain('<h3')
    expect(html).toContain('Title 3</h3>')
    expect(html).toContain('<h4')
    expect(html).toContain('Title 4</h4>')
  })

  it('parses bullet lists and numbered lists', () => {
    const bullets = '- First\n- Second'
    const bulletHtml = markdownToHtml(bullets)
    expect(bulletHtml).toContain('<ul')
    expect(bulletHtml).toContain('<li>First</li>')
    expect(bulletHtml).toContain('<li>Second</li>')
    expect(bulletHtml).toContain('</ul>')

    const numbered = '1. Step one\n2. Step two'
    const numberedHtml = markdownToHtml(numbered)
    expect(numberedHtml).toContain('<ol')
    expect(numberedHtml).toContain('<li>Step one</li>')
    expect(numberedHtml).toContain('<li>Step two</li>')
    expect(numberedHtml).toContain('</ol>')
  })

  it('parses blockquotes and horizontal rules', () => {
    const md = '> Notable quote\n---\nRegular text'
    const html = markdownToHtml(md)
    expect(html).toContain('<blockquote')
    expect(html).toContain('Notable quote</blockquote>')
    expect(html).toContain('<hr')
  })

  it('parses code blocks', () => {
    const md = '```ts\nconst x = 10;\n```'
    const html = markdownToHtml(md)
    expect(html).toContain('<pre')
    expect(html).toContain('const x = 10;')
  })
})
