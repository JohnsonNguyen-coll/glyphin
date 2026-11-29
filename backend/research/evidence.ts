import { createHash } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { sources } from './feed.js'

const topicSchema = z.object({
  id: z.number().int().positive(), title: z.string(), posts_count: z.number().int().positive(),
  last_posted_at: z.string().datetime({ offset: true }).nullable(),
  post_stream: z.object({ posts: z.array(z.object({
    post_number: z.number().int().positive(), cooked: z.string(), version: z.number().int().positive().optional(),
  })) }),
})

export type EvidenceSnapshot = {
  source: string; url: string; title: string; capturedAt: string; lastPostAt: string | null;
  postCount: number; originalVersion: number | null; originalDigest: string;
}

export class UnsupportedSource extends Error {}

export function officialTopic(value: string) {
  let url: URL
  try { url = new URL(value) }
  catch { throw new UnsupportedSource('Enter a link to a governance discussion.') }
  const source = sources.find(item => item.origin === url.origin)
  const id = /^\/t\/(?:[^/]+\/)?([1-9]\d{0,11})\/?$/.exec(url.pathname)?.[1]
  if (!source || !id || url.username || url.password) {
    throw new UnsupportedSource('Use a discussion link from Aave, Uniswap or Arbitrum Governance.')
  }
  return { source: source.name, id: Number(id), url: `${source.origin}/t/${id}` }
}

export async function captureEvidence(value: string): Promise<EvidenceSnapshot> {
  const topic = officialTopic(value)
  const response = await fetch(`${topic.url}.json`, {
    headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw new Error(`The governance source returned ${response.status}.`)
  const data = topicSchema.parse(await response.json())
  const original = data.post_stream.posts.find(post => post.post_number === 1)
  if (data.id !== topic.id || !original) throw new Error('The source did not return the original post.')
  return {
    source: topic.source, url: topic.url, title: data.title, capturedAt: new Date().toISOString(),
    lastPostAt: data.last_posted_at, postCount: data.posts_count, originalVersion: original.version ?? null,
    originalDigest: createHash('sha256').update(original.cooked).digest('hex'),
  }
}

export async function researchEvidence(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'Method not allowed' }))
    return
  }
  try {
    const url = new URL(request.url ?? '/', 'http://localhost').searchParams.get('url') ?? ''
    const snapshot = await captureEvidence(url)
    response.end(JSON.stringify(snapshot))
  } catch (error) {
    const unsupported = error instanceof UnsupportedSource
    response.writeHead(unsupported ? 400 : 502).end(JSON.stringify({
      error: unsupported ? error.message : 'The original source could not be checked. Try again shortly.',
    }))
  }
}
