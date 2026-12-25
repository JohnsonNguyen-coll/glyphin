import { z } from 'zod'

export class OpenRouterResponseError extends Error {
  constructor(readonly status: number) { super('OpenRouter request failed') }
}

type ModelConfig = { apiKey: string; model: string }
type Message = { role: 'system' | 'user' | 'assistant'; content: string }
type Completion = { messages: Message[]; maxTokens: number; signal: AbortSignal }

const completionSchema = z.object({ choices: z.array(z.object({
  message: z.object({ content: z.string() }),
})).min(1) })
const chunkSchema = z.object({
  error: z.unknown().optional(),
  choices: z.array(z.object({
    delta: z.object({ content: z.string().nullish() }).optional(),
    finish_reason: z.string().nullish(),
  })).optional(),
})

export function openRouterModel(purpose: 'chat' | 'summary'): ModelConfig | undefined {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim()
  const model = (purpose === 'chat' ? process.env.GLYPHIN_CHAT_MODEL : process.env.GLYPHIN_SUMMARY_MODEL)?.trim()
  if (apiKey && model) return { apiKey, model }
}

async function request(config: ModelConfig, input: Completion, stream: boolean, schema?: Record<string, unknown>) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: input.signal,
    headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: config.model, messages: input.messages, max_tokens: input.maxTokens, stream,
      ...(stream ? {} : { temperature: 0 }),
      ...(schema ? {
        response_format: { type: 'json_schema', json_schema: { name: 'story_summary', strict: true, schema } },
        provider: { require_parameters: true },
      } : {}),
    }),
  })
  if (!response.ok) {
    await response.body?.cancel()
    throw new OpenRouterResponseError(response.status)
  }
  return response
}

export async function completeWithOpenRouter(config: ModelConfig, input: Completion, schema?: Record<string, unknown>) {
  const response = await request(config, input, false, schema)
  const result = completionSchema.parse(await response.json())
  return result.choices[0].message.content.trim()
}

export async function streamWithOpenRouter(config: ModelConfig, input: Completion) {
  const response = await request(config, input, true)
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    await response.body?.cancel()
    throw new Error('Expected an OpenRouter event stream')
  }

  let buffer = ''
  let data: string[] = []
  let hasText = false
  const encoder = new TextEncoder()
  return response.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream<string, Uint8Array>({
    transform(chunk, controller) {
      buffer += chunk
      let end = buffer.indexOf('\n')
      while (end !== -1) {
        const line = buffer.slice(0, end).replace(/\r$/, '')
        buffer = buffer.slice(end + 1)
        if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
        if (!line && data.length) {
          const event = data.join('\n')
          data = []
          if (event === '[DONE]') {
            if (!hasText) throw new Error('OpenRouter returned no text')
            controller.terminate()
            return
          }
          const result = chunkSchema.parse(JSON.parse(event))
          const choice = result.choices?.[0]
          if (result.error || choice?.finish_reason === 'error') throw new Error('OpenRouter stream failed')
          const text = choice?.delta?.content
          if (text) {
            hasText = true
            controller.enqueue(encoder.encode(text))
          }
        }
        end = buffer.indexOf('\n')
      }
    },
    flush() { throw new Error('OpenRouter stream ended early') },
  }))
}
