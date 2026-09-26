import { describe, expect, it } from 'vitest'
import { sanitizeLessonHtml, lessonBodyHtml } from '@/lib/lesson-html'

describe('sanitizeLessonHtml', () => {
  it('keeps the formatting the page editor produces', () => {
    const html =
      '<h2>Intro</h2><p><strong>Bold</strong> <em>it</em> <s>old</s> <code>x</code></p>' +
      '<ul><li>a</li></ul><ol><li>b</li></ol><blockquote>q</blockquote><pre><code>c</code></pre><hr>'
    expect(sanitizeLessonHtml(html)).toBe(
      '<h2>Intro</h2><p><strong>Bold</strong> <em>it</em> <s>old</s> <code>x</code></p>' +
        '<ul><li>a</li></ul><ol><li>b</li></ol><blockquote>q</blockquote><pre><code>c</code></pre><hr />',
    )
  })

  it('removes script and style elements with their contents', () => {
    expect(sanitizeLessonHtml('<p>hi</p><script>alert(1)</script><style>p{}</style>')).toBe('<p>hi</p>')
  })

  it('strips event handler attributes', () => {
    expect(sanitizeLessonHtml('<img src="https://x.test/a.png" onerror="alert(1)">')).toBe(
      '<img src="https://x.test/a.png" />',
    )
  })

  it('drops javascript: and data: links', () => {
    expect(sanitizeLessonHtml('<a href="javascript:alert(1)">x</a>')).not.toContain('javascript')
    expect(sanitizeLessonHtml('<a href="JaVaScRiPt:alert(1)">x</a>')).not.toMatch(/javascript/i)
    expect(sanitizeLessonHtml('<a href="data:text/html,<b>x</b>">x</a>')).not.toContain('data:')
  })

  it('removes svg, iframe, object, embed and form payloads', () => {
    const out = sanitizeLessonHtml(
      '<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>' +
        '<iframe src="https://evil.test"></iframe><object data="x"></object><embed src="x"><form><input></form>',
    )
    expect(out).not.toMatch(/svg|iframe|object|embed|form|input|javascript/i)
  })

  it('forces links to open safely in a new tab', () => {
    expect(sanitizeLessonHtml('<a href="https://ok.test">ok</a>')).toBe(
      '<a href="https://ok.test" target="_blank" rel="noopener noreferrer">ok</a>',
    )
  })

  it('drops class and style attributes (the page stylesheet owns the look)', () => {
    expect(sanitizeLessonHtml('<p class="text-red-500" style="color:red">x</p>')).toBe('<p>x</p>')
  })

  it('only allows http(s) images', () => {
    expect(sanitizeLessonHtml('<img src="data:image/svg+xml;base64,AAAA">')).toBe('<img />')
  })
})

describe('lessonBodyHtml', () => {
  it('converts legacy markdown before sanitizing', () => {
    expect(lessonBodyHtml('# Title\n\nSome **bold** text')).toBe(
      '<h1>Title</h1>\n<p>Some <strong>bold</strong> text</p>',
    )
  })

  it('returns an empty string for empty content', () => {
    expect(lessonBodyHtml(null)).toBe('')
    expect(lessonBodyHtml('   ')).toBe('')
  })
})
