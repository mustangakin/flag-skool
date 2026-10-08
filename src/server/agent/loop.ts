import 'server-only'

import type Anthropic from '@anthropic-ai/sdk'
import { LIMITS, type Usage } from '@/server/agent/config'
import type { ModelPort } from '@/server/agent/model'
import type { AgentTool, ToolContext } from '@/server/agent/tools'
import { submitAnswerInput, type SubmitAnswerInput } from '@/server/agent/tools'

export type TraceEntry = { tool: string; ok: boolean; ms: number; input: unknown }

export type LoopResult =
  | { kind: 'submitted'; answer: SubmitAnswerInput; usage: Usage; trace: TraceEntry[]; model: string }
  | { kind: 'refused'; usage: Usage; trace: TraceEntry[]; model: string }
  | { kind: 'no_answer'; usage: Usage; trace: TraceEntry[]; model: string }

function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  }
}

const TRACE_INPUT_CHARS = 300

/**
 * The harness-owned tool loop. Runs the model with the allowed tools until it
 * calls submit_answer, refuses, or hits the step budget. Tool errors go back to
 * the model as error results; they never crash the run.
 */
export async function runToolLoop(a: {
  model: ModelPort
  modelId: string
  system: string[]
  tools: AgentTool[]
  ctx: ToolContext
  userMessage: string
}): Promise<LoopResult> {
  const byName = new Map(a.tools.map((t) => [t.name, t]))
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: a.userMessage }]
  const trace: TraceEntry[] = []
  let usage: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }

  for (let step = 0; step < LIMITS.maxSteps; step++) {
    const res = await a.model.create({
      model: a.modelId,
      system: a.system,
      tools: a.tools.map((t) => t.definition),
      messages,
      maxTokens: LIMITS.maxOutputTokens,
    })
    usage = addUsage(usage, res.usage)
    if (res.stopReason === 'refusal') return { kind: 'refused', usage, trace, model: a.modelId }

    const toolUses = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use')

    const submit = toolUses.find((t) => t.name === 'submit_answer')
    if (submit) {
      const parsed = submitAnswerInput.safeParse(submit.input)
      trace.push({ tool: 'submit_answer', ok: parsed.success, ms: 0, input: null })
      if (parsed.success) return { kind: 'submitted', answer: parsed.data, usage, trace, model: a.modelId }
    }

    if (toolUses.length === 0) {
      // The model ended without submitting. Nudge it once more within budget.
      messages.push({ role: 'assistant', content: res.content })
      messages.push({ role: 'user', content: 'Finish by calling submit_answer.' })
      continue
    }

    messages.push({ role: 'assistant', content: res.content })
    const results: Anthropic.ToolResultBlockParam[] = []
    for (const use of toolUses) {
      const started = Date.now()
      const tool = byName.get(use.name)
      try {
        if (!tool) throw new Error(`Tool "${use.name}" is not available.`)
        if (use.name === 'submit_answer') throw new Error('Invalid submit_answer input. Check the schema and try again.')
        const output = await tool.run(use.input, a.ctx)
        results.push({ type: 'tool_result', tool_use_id: use.id, content: output })
        trace.push({ tool: use.name, ok: true, ms: Date.now() - started, input: clip(use.input) })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tool failed.'
        results.push({ type: 'tool_result', tool_use_id: use.id, content: message, is_error: true })
        trace.push({ tool: use.name, ok: false, ms: Date.now() - started, input: clip(use.input) })
      }
    }
    messages.push({ role: 'user', content: results })
  }
  return { kind: 'no_answer', usage, trace, model: a.modelId }
}

function clip(input: unknown): unknown {
  const s = JSON.stringify(input) ?? ''
  return s.length > TRACE_INPUT_CHARS ? `${s.slice(0, TRACE_INPUT_CHARS)}…` : input
}
