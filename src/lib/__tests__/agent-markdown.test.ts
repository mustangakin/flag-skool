import { describe, expect, test } from 'vitest'
import { renderAgentMarkdown } from '@/lib/agent-markdown'

describe('renderAgentMarkdown', () => {
  test('renders bold, lists and internal links', () => {
    const html = renderAgentMarkdown('**Payouts:**\n\n- Open [Settings](/flag-skool/classroom/c/l1)\n- Pick a bank')
    expect(html).toContain('<strong>Payouts:</strong>')
    expect(html).toContain('<li>')
    expect(html).toContain('<a href="/flag-skool/classroom/c/l1">Settings</a>')
  })

  test('never emits raw HTML from the model', () => {
    const html = renderAgentMarkdown('hi <img src=x onerror=alert(1)> <script>alert(2)</script>')
    expect(html).not.toMatch(/<img|<script|onerror=/i)
  })

  test('drops images and javascript links', () => {
    const html = renderAgentMarkdown('![pixel](https://tracker.example/p.gif) [x](javascript:alert(1))')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('javascript:')
  })

  test('off-site links are unwrapped to plain text', () => {
    const html = renderAgentMarkdown('Pay here: [secure link](https://evil.example/pay) or [x](//evil.example)')
    expect(html).not.toContain('<a')
    expect(html).toContain('secure link')
  })
})
