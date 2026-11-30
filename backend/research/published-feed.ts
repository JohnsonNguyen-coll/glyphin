import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { XMLParser } from 'fast-xml-parser'
import { z } from 'zod'

const publishers = [
  { key: 'coindesk', name: 'CoinDesk', rss: 'https://www.coindesk.com/arc/outboundfeeds/rss', origin: 'https://www.coindesk.com', type: 'press' },
  { key: 'ethereum', name: 'Ethereum Foundation', rss: 'https://blog.ethereum.org/en/feed.xml', origin: 'https://blog.ethereum.org', type: 'official' },
] as const
type Publisher = typeof publishers[number]
const parser = new XMLParser({ ignoreAttributes: true, processEntities: false, parseTagValue: false })
const article = z.object({
  id: z.string(), url: z.string().url(), title: z.string().min(1).max(300),
  publishedAt: z.string().datetime(), excerpt: z.string().max(350),
})
const rssItem = z.object({ title: z.string(), link: z.string(), pubDate: z.string(), description: z.string().optional() })
const rss = z.object({ rss: z.object({ channel: z.object({ item: z.unknown() }) }) })
type Article = z.infer<typeof article>
type Cached = { articles: Article[]; expires: number; unavailable: boolean }
const cache = new Map<string, Cached>()
const pending = new Map<string, Promise<Cached>>()

function plain(html: string) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, name: string) =>
      ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" })[name] ?? '')
    .replace(/\s+/g, ' ').trim()
}

function articleId(publisher: Publisher, url: string) {
  return publisher.key + '-' + createHash('sha256').update(url).digest('hex').slice(0, 28)
}

function canonical(publisher: Publisher, link: string) {
  if (link.length > 2048) return
  try {
    const url = new URL(link.trim())
    if (url.origin !== publisher.origin || url.username || url.password || url.pathname === '/') return
    url.search = ''
    url.hash = ''
    return url.href
  } catch { return undefined }
}

function parseFeed(publisher: Publisher, xml: string): Article[] {
  if (xml.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unexpected RSS document')
  const value = rss.parse(parser.parse(xml)).rss.channel.item
  const items = Array.isArray(value) ? value : [value]
  return items.slice(0, 20).flatMap(item => {
    const result = rssItem.safeParse(item)
    if (!result.success) return []
    const url = canonical(publisher, result.data.link)
    const published = Date.parse(result.data.pubDate)
    const title = plain(result.data.title).slice(0, 300)
    if (!url || !title || !Number.isFinite(published)) return []
    const words = plain(result.data.description ?? '').split(/\s+/).filter(Boolean)
    const brief = words.slice(0, 24).join(' ')
    const excerpt = brief.slice(0, 345) + (words.length > 24 || brief.length > 345 ? '…' : '')
    return [{ id: articleId(publisher, url), url, publishedAt: new Date(published).toISOString(), title, excerpt }]
  })
}

const archive = (publisher: Publisher) => resolve('.glyphin', 'published-feed', publisher.key + '.json')

async function loadArchive(publisher: Publisher): Promise<Article[]> {
  try {
    return z.array(article).max(250).parse(JSON.parse(await readFile(archive(publisher), 'utf8')))
      .filter(item => canonical(publisher, item.url) === item.url && item.id === articleId(publisher, item.url))
  } catch { return [] }
}

async function saveArchive(publisher: Publisher, articles: Article[]) {
  await mkdir(resolve('.glyphin', 'published-feed'), { recursive: true })
  const target = archive(publisher)
  const temporary = target + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, JSON.stringify(articles), { flag: 'wx' })
    await rename(temporary, target)
  } finally { await unlink(temporary).catch(() => undefined) }
}

async function refresh(publisher: Publisher): Promise<Cached> {
  const previous = cache.get(publisher.key)?.articles ?? await loadArchive(publisher)
  try {
    const response = await fetch(publisher.rss, {
      headers: { accept: 'application/rss+xml, application/xml' }, redirect: 'error', signal: AbortSignal.timeout(7000),
    })
    if (!response.ok) throw new Error('RSS unavailable')
    const fresh = parseFeed(publisher, await response.text())
    if (!fresh.length) throw new Error('RSS contains no articles')
    const articles = [...new Map([...previous, ...fresh].map(item => [item.id, item])).values()]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 250)
    await saveArchive(publisher, articles).catch(() => undefined)
    return { articles, expires: Date.now() + 300_000, unavailable: false }
  } catch { return { articles: previous, expires: Date.now() + 60_000, unavailable: true } }
}

function publisherFeed(publisher: Publisher): Promise<Cached> {
  const stored = cache.get(publisher.key)
  if (stored && stored.expires > Date.now()) return Promise.resolve(stored)
  const active = pending.get(publisher.key)
  if (active) return active
  const refreshPending = refresh(publisher).then(result => {
    cache.set(publisher.key, result)
    return result
  }).finally(() => pending.delete(publisher.key))
  pending.set(publisher.key, refreshPending)
  return refreshPending
}

function describe(publisher: Publisher, item: Article) {
  return { ...item, source: publisher.name, type: publisher.type, favicon: publisher.origin + '/favicon.ico' }
}

export async function publicArticles() {
  const results = await Promise.all(publishers.map(publisherFeed))
  return {
    articles: results.flatMap((result, index) => result.articles.slice(0, 18).map(item => describe(publishers[index], item))),
    unavailable: publishers.filter((_, index) => results[index].unavailable).map(item => item.name),
  }
}

export async function publicArticle(id: string) {
  const target = /^(coindesk|ethereum)-[a-f0-9]{28}$/.exec(id)
  const publisher = publishers.find(item => item.key === target?.[1])
  if (!publisher) return
  const item = (await publisherFeed(publisher)).articles.find(article => article.id === id)
  if (item) return describe(publisher, item)
}

export async function capturePublishedArticle(link: string) {
  for (const publisher of publishers) {
    const url = canonical(publisher, link)
    if (!url) continue
    const story = await publicArticle(articleId(publisher, url))
    if (!story) return
    return {
      kind: 'article' as const, url, title: story.title, source: story.source,
      capturedAt: new Date().toISOString(), publishedAt: story.publishedAt,
      originalDigest: createHash('sha256').update(JSON.stringify([story.title, story.publishedAt, story.excerpt])).digest('hex'),
    }
  }
}
