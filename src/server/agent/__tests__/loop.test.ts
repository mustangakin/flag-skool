import { describe, expect, test, vi } from 'vitest'
import type Anthropic from '@anthropic-ai/sdk'
import { runToolLoop } from '@/server/agent/loop'
import type { ModelPort, ModelResponse } from '@/server/agent/model'
import type { AgentTool, ToolContext } from '@/server/agent/tools'
import { LIMITS } from '@/server/agent/config'

vi.mock('@/server/agent/knowledge/search', () => ({ searchKnowledge: vi.fn(), lockedCourseMatches: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))

const usage = { inputTokens: 100, outputTokens: 10, cacheReadTokens: 0, cacheWriteTokens: 0 }

function toolUse(name: string, input: unknown, id = name): Anthropic.ContentBlock {
  return { type: 'tool_use', id, name, input } as Anthropic.ContentBlock
}

function scripted(responses: Partial<ModelResponse>[]): ModelPort & { calls: number } {
  const port = {
    calls: 0,
    async create() {
      const r = responses[Math.min(port.calls, responses.length - 1)]
      port.calls++
      return { content: [], stopReason: 'tool_use', usage, ...r } as ModelResponse
    },
  }
  return port
}

const search: AgentTool = {
  name: 'search_knowledge',
  tier: 1,
  definition: { name: 'search_knowledge', input_schema: { type: 'object' } },
  run: vi.fn(async () => '{"results":[]}'),
}
const broken: AgentTool = {
  name: 'get_course_outline',
  tier: 1,
  definition: { name: 'get_course_outline', input_schema: { type: 'object' } },
  run: async () => {
    throw new Error('db down')
  },
}
const submit: AgentTool = {
  name: 'submit_answer',
  tier: 2,
  definition: { name: 'submit_answer', input_schema: { type: 'object' } },
  run: async () => 'Received.',
}
const ctx = { communityId: 'c', scope: { allowedCourseIds: [], locked: [] }, seen: new Map() } as ToolContext
const answer = { outcome: 'answer', answer: 'Go to Settings, then Payouts.', cited_ids: ['k1'] }

function loop(model: ModelPort) {
  return runToolLoop({ model, modelId: 'claude-haiku-4-5', system: ['rules'], tools: [search, broken, submit], ctx, userMessage: 'q' })
}

describe('runToolLoop', () => {
  test('runs tools, then returns the submitted answer with summed usage', async () => {
    const model = scripted([
      { content: [toolUse('search_knowledge', { query: 'payouts' })] },
      { content: [toolUse('submit_answer', answer)], stopReason: 'end_turn' },
    ])
    const res = await loop(model)
    expect(res.kind).toBe('submitted')
    if (res.kind === 'submitted') expect(res.answer).toEqual(answer)
    expect(res.usage.inputTokens).toBe(200)
    expect(res.trace.map((t) => t.tool)).toEqual(['search_knowledge', 'submit_answer'])
  })

  test('a failing tool goes back to the model as an error result, not a crash', async () => {
    const model = scripted([
      { content: [toolUse('get_course_outline', {})] },
      { content: [toolUse('submit_answer', answer)] },
    ])
    const res = await loop(model)
    expect(res.kind).toBe('submitted')
    expect(res.trace[0]).toMatchObject({ tool: 'get_course_outline', ok: false })
  })

  test('tools outside the allowed set are refused', async () => {
    const model = scripted([
      { content: [toolUse('send_dm', { to: 'everyone' })] },
      { content: [toolUse('submit_answer', answer)] },
    ])
    const res = await loop(model)
    expect(res.trace[0]).toMatchObject({ tool: 'send_dm', ok: false })
  })

  test('stops on a refusal', async () => {
    const res = await loop(scripted([{ stopReason: 'refusal' }]))
    expect(res.kind).toBe('refused')
  })

  test('gives up after the step budget when nothing is submitted', async () => {
    const model = scripted([{ content: [{ type: 'text', text: 'hmm', citations: null } as Anthropic.ContentBlock], stopReason: 'end_turn' }])
    const res = await loop(model)
    expect(res.kind).toBe('no_answer')
    expect(model.calls).toBe(LIMITS.maxSteps)
  })

  test('an invalid submit_answer is reported back and can be corrected', async () => {
    const model = scripted([
      { content: [toolUse('submit_answer', { outcome: 'maybe' })] },
      { content: [toolUse('submit_answer', answer, 'second')] },
    ])
    const res = await loop(model)
    expect(res.kind).toBe('submitted')
    expect(model.calls).toBe(2)
  })
})
