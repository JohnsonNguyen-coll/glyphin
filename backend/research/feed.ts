import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'

export const sources = [
  { name: 'Aave Governance', origin: 'https://governance.aave.com' },
  { name: 'Uniswap Governance', origin: 'https://gov.uniswap.org' },
  { name: 'Arbitrum Governance', origin: 'https://forum.arbitrum.foundation' },
]

const discourse = z.object({ topic_list: z.object({ topics: z.array(z.object({
  id: z.number().int().positive(), slug: z.string(), title: z.string(), pinned: z.boolean(),
  created_at: z.string().datetime({ offset: true }),
})) }) })

export type ResearchStory = { url: string; title: string; source: string; publishedAt: string }
type Feed = { stories: ResearchStory[]; unavailable: string[]; checkedAt: string }
const cache = new Map<string, { stories: ResearchStory[]; expires: number }>()
let pending: Promise<Feed> | undefined

async function refreshFeed(): Promise<Feed> {
  const results = await Promise.allSettled(sources.map(async ({ name, origin }) => {
    const previous = cache.get(origin)
    if (previous && previous.expires > Date.now()) return previous.stories
    const response = await fetch(`${origin}/latest.json`, {
      headers: { accept: 'application/json' }, signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) throw new Error(`${name} returned ${response.status}`)
    const { topic_list } = discourse.parse(await response.json())
    const stories = topic_list.topics.filter(topic => !topic.pinned).slice(0, 18).map(topic => ({
      url: `${origin}/t/${encodeURIComponent(topic.slug)}/${topic.id}`,
      title: topic.title, source: name, publishedAt: topic.created_at,
    }))
    cache.set(origin, { stories, expires: Date.now() + 5 * 60_000 })
    return stories
  }))
  const stories = results.flatMap((result, index) => result.status === 'fulfilled'
    ? result.value : cache.get(sources[index].origin)?.stories ?? [])
  stories.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  return {
    stories, checkedAt: new Date().toISOString(),
    unavailable: sources.filter((_, index) => results[index].status === 'rejected').map(source => source.name),
  }
}

export function getResearchFeed() {
  pending ??= refreshFeed().finally(() => { pending = undefined })
  return pending
}

export async function researchFeed(request: IncomingMessage, response: ServerResponse) {
  response.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET' }).end(JSON.stringify({ error: 'Method not allowed' }))
    return
  }
  const feed = await getResearchFeed()
  response.writeHead(feed.unavailable.length === sources.length && !feed.stories.length ? 503 : 200)
    .end(JSON.stringify(feed))
}
