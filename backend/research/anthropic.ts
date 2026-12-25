import { z } from 'zod'
import { streamModelText } from './model-stream'

type Message = { role: 'user' | 'assistant'; content: string }
type ClaudeConfig = { apiKey: string; model: string }

export class AnthropicResponseError extends Error {
  constructor(readonly status: number) { super('Anthropic request failed') }
}

export function anthropicModel(): ClaudeConfig | undefined {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim()
  if (!apiKey) return
  return { apiKey, model: process.env.GLYPHIN_ANTHROPIC_CHAT_MODEL?.trim() || 'claude-haiku-4-5-20251001' }
}

const streamEvent = z.object({
  type: z.string(),
  delta: z.object({ type: z.string().optional(), text: z.string().optional(), stop_reason: z.string().nullish() }).optional(),
})

export async function streamWithAnthropic(config: ClaudeConfig, input: {
  system: string; messages: Message[]; maxTokens: number; signal: AbortSignal;
}) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: input.signal,
    headers: { 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.model, system: input.system, messages: input.messages, max_tokens: input.maxTokens, stream: true,
    }),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new AnthropicResponseError(response.status)
  }
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    await response.body?.cancel()
    throw new Error('Expected an Anthropic event stream')
  }
  return streamModelText(response.body, 'Anthropic', data => {
    const event = streamEvent.parse(JSON.parse(data))
    if (event.type === 'error' || (event.type === 'message_delta' && event.delta?.stop_reason === 'refusal')) {
      throw new Error('Anthropic stream failed')
    }
    if (event.type === 'message_stop') return { done: true }
    return { text: event.type === 'content_block_delta' && event.delta?.type === 'text_delta' ? event.delta.text : undefined }
  })
}
