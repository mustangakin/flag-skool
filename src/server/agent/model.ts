import 'server-only'

import Anthropic from '@anthropic-ai/sdk'
import type { Usage } from '@/server/agent/config'

/**
 * The harness's only door to a model provider. Agents call `ModelPort.create`
 * with SDK-shaped params; swapping or adding a provider means another adapter,
 * not changes in the agents.
 */
export type ModelRequest = {
  model: string
  /** Stable system blocks first; the last one gets the cache breakpoint. */
  system: string[]
  tools: Anthropic.Tool[]
  messages: Anthropic.MessageParam[]
  maxTokens: number
}

export type ModelResponse = {
  content: Anthropic.ContentBlock[]
  stopReason: Anthropic.StopReason | null
  usage: Usage
}

export interface ModelPort {
  create(req: ModelRequest): Promise<ModelResponse>
}

/** True for failures worth retrying later (rate limits, overload, network). */
export function isRetryableModelError(err: unknown): boolean {
  if (err instanceof Anthropic.RateLimitError) return true
  if (err instanceof Anthropic.InternalServerError) return true
  if (err instanceof Anthropic.APIConnectionError) return true
  if (err instanceof Anthropic.APIError && typeof err.status === 'number' && err.status >= 500) return true
  return false
}

let client: Anthropic | null = null

function getClient(): Anthropic {
  // The SDK retries 429/5xx twice itself; the job queue retries beyond that.
  client ??= new Anthropic({ maxRetries: 2, timeout: 60_000 })
  return client
}

export const anthropicModel: ModelPort = {
  async create(req) {
    const system: Anthropic.TextBlockParam[] = req.system.map((text, i) => ({
      type: 'text',
      text,
      // One breakpoint at the end of the stable prefix (tools + system).
      ...(i === req.system.length - 1 ? { cache_control: { type: 'ephemeral' as const } } : {}),
    }))
    const response = await getClient().messages.create({
      model: req.model,
      max_tokens: req.maxTokens,
      system,
      tools: req.tools,
      tool_choice: { type: 'auto' },
      messages: req.messages,
    })
    return {
      content: response.content,
      stopReason: response.stop_reason,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    }
  },
}
