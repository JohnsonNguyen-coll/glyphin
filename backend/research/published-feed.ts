import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { XMLParser } from 'fast-xml-parser'
import { z } from 'zod'

type Publisher = {
  key: string; name: string; rss: string; origin: string
  type: 'press' | 'official' | 'preprint' | 'publication'
  topic?: 'quantum' | 'technology'
  format?: 'atom' | 'rdf'
}

const publishers: Publisher[] = [
  { key: 'coindesk', name: 'CoinDesk', rss: 'https://www.coindesk.com/arc/outboundfeeds/rss', origin: 'https://www.coindesk.com', type: 'press' },
  { key: 'ethereum', name: 'Ethereum Foundation', rss: 'https://blog.ethereum.org/en/feed.xml', origin: 'https://blog.ethereum.org', type: 'official' },
  { key: 'mit-q', name: 'MIT News', rss: 'https://news.mit.edu/rss/topic/quantum-computing', origin: 'https://news.mit.edu', type: 'official', topic: 'quantum' },
  { key: 'arxiv', name: 'arXiv · Quantum Physics', rss: 'https://export.arxiv.org/api/query?search_query=cat%3Aquant-ph&sortBy=submittedDate&sortOrder=descending&max_results=20', origin: 'https://arxiv.org', type: 'preprint', topic: 'quantum', format: 'atom' },
  { key: 'nature-q', name: 'Nature Portfolio', rss: 'https://www.nature.com/subjects/quantum-information.rss', origin: 'https://www.nature.com', type: 'publication', topic: 'quantum' },
  { key: 'aws-q', name: 'AWS Quantum Computing', rss: 'https://aws.amazon.com/blogs/quantum-computing/feed/', origin: 'https://aws.amazon.com', type: 'official', topic: 'quantum' },
  { key: 'quanta', name: 'Quanta Magazine', rss: 'https://www.quantamagazine.org/tag/quantum-computing/feed/', origin: 'https://www.quantamagazine.org', type: 'press', topic: 'quantum' },
  { key: 'q-insider', name: 'The Quantum Insider', rss: 'https://thequantuminsider.com/feed/', origin: 'https://thequantuminsider.com', type: 'press', topic: 'quantum' },
  { key: 'prxquantum', name: 'PRX Quantum', rss: 'https://feeds.aps.org/rss/recent/prxquantum.xml', origin: 'https://link.aps.org', type: 'publication', topic: 'quantum', format: 'rdf' },
  { key: 'qfrontiers', name: 'Quantum Frontiers', rss: 'https://quantumfrontiers.com/feed/', origin: 'https://quantumfrontiers.com', type: 'official', topic: 'quantum' },
  { key: 'sd-quantum', name: 'ScienceDaily Quantum', rss: 'https://www.sciencedaily.com/rss/computers_math/quantum_computers.xml', origin: 'https://www.sciencedaily.com', type: 'press', topic: 'quantum' },
  { key: 'nist', name: 'NIST', rss: 'https://www.nist.gov/news-events/news/rss.xml', origin: 'https://www.nist.gov', type: 'official', topic: 'technology' },
  { key: 'google-r', name: 'Google Research', rss: 'https://research.google/blog/rss/', origin: 'https://research.google', type: 'official', topic: 'technology' },
  { key: 'deepmind', name: 'Google DeepMind', rss: 'https://deepmind.google/blog/rss.xml', origin: 'https://deepmind.google', type: 'official', topic: 'technology' },
  { key: 'ms-research', name: 'Microsoft Research', rss: 'https://www.microsoft.com/en-us/research/blog/feed/', origin: 'https://www.microsoft.com', type: 'official', topic: 'technology' },
  { key: 'meta-eng', name: 'Engineering at Meta', rss: 'https://engineering.fb.com/feed/', origin: 'https://engineering.fb.com', type: 'official', topic: 'technology' },
  { key: 'cloudflare', name: 'Cloudflare', rss: 'https://blog.cloudflare.com/rss/', origin: 'https://blog.cloudflare.com', type: 'official', topic: 'technology' },
  { key: 'openai', name: 'OpenAI', rss: 'https://openai.com/news/rss.xml', origin: 'https://openai.com', type: 'official', topic: 'technology' },
  { key: 'hf', name: 'Hugging Face', rss: 'https://huggingface.co/blog/feed.xml', origin: 'https://huggingface.co', type: 'publication', topic: 'technology' },
  { key: 'kubernetes', name: 'Kubernetes', rss: 'https://kubernetes.io/feed.xml', origin: 'https://kubernetes.io', type: 'official', topic: 'technology' },
  { key: 'cncf', name: 'CNCF', rss: 'https://www.cncf.io/feed/', origin: 'https://www.cncf.io', type: 'official', topic: 'technology' },
  { key: 'aws-arch', name: 'AWS Architecture', rss: 'https://aws.amazon.com/blogs/architecture/feed/', origin: 'https://aws.amazon.com', type: 'official', topic: 'technology' },
  { key: 'rust', name: 'Rust Blog', rss: 'https://blog.rust-lang.org/feed.xml', origin: 'https://blog.rust-lang.org', type: 'official', topic: 'technology', format: 'atom' },
  { key: 'google-oss', name: 'Google Open Source', rss: 'https://opensource.googleblog.com/feeds/posts/default?alt=rss', origin: 'https://opensource.googleblog.com', type: 'official', topic: 'technology' },
  { key: 'mit-tr', name: 'MIT Technology Review', rss: 'https://www.technologyreview.com/feed/', origin: 'https://www.technologyreview.com', type: 'press', topic: 'technology' },
  { key: 'eff', name: 'Electronic Frontier Foundation', rss: 'https://www.eff.org/rss/updates.xml', origin: 'https://www.eff.org', type: 'official', topic: 'technology' },
  { key: 'arbitrum-b', name: 'Arbitrum Blog', rss: 'https://blog.arbitrum.io/rss/', origin: 'https://blog.arbitrum.io', type: 'official' },
]
const parser = new XMLParser({ ignoreAttributes: true, processEntities: false, parseTagValue: false })
const article = z.object({
  id: z.string(), url: z.string().url(), title: z.string().min(1).max(300),
  publishedAt: z.string().datetime(), excerpt: z.string().max(350), abstract: z.string().max(2200).optional(),
})
const rssItem = z.object({ title: z.string(), link: z.string(), pubDate: z.string(), description: z.string().optional() })
const rss = z.object({ rss: z.object({ channel: z.object({ item: z.unknown() }) }) })
const atomItem = z.object({ title: z.string(), id: z.string(), published: z.string(), summary: z.string().optional(), content: z.string().optional() })
  .transform(({ title, id, published, summary, content }) => ({ title, link: id, pubDate: published, description: summary ?? content }))
const atom = z.object({ feed: z.object({ entry: z.unknown() }) })
const rdf = z.object({ 'rdf:RDF': z.object({ item: z.unknown() }) })
const rdfItem = z.object({ title: z.string(), link: z.string(), 'dc:date': z.string(), description: z.string().optional() })
  .transform(({ title, link, 'dc:date': pubDate, description }) => ({ title, link, pubDate, description }))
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
    if (url.protocol === 'http:' && !url.port && 'https://' + url.hostname === publisher.origin) url.protocol = 'https:'
    if (url.origin !== publisher.origin || url.username || url.password || url.pathname === '/') return
    if (publisher.type === 'preprint' && !/^\/abs\/(?:\d{4}\.\d{4,5}|[a-z-]+(?:\.[A-Z]{2})?\/\d{7})(?:v\d+)?$/i.test(url.pathname)) return
    url.search = ''
    url.hash = ''
    return url.href
  } catch { return undefined }
}

function parseFeed(publisher: Publisher, xml: string): Article[] {
  if (xml.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('Unexpected RSS document')
  const document: unknown = parser.parse(xml)
  const format = publisher.format
  const value = format === 'atom' ? atom.parse(document).feed.entry : format === 'rdf' ? rdf.parse(document)['rdf:RDF'].item : rss.parse(document).rss.channel.item
  const itemSchema = format === 'atom' ? atomItem : format === 'rdf' ? rdfItem : rssItem
  const items = Array.isArray(value) ? value : [value]
  return items.slice(0, 20).flatMap(item => {
    const record = itemSchema.safeParse(item).data
    if (!record) return []
    const url = canonical(publisher, record.link)
    const published = Date.parse(record.pubDate)
    const title = plain(record.title).slice(0, 300)
    if (!url || !title || !Number.isFinite(published)) return []
    const description = plain(record.description ?? '')
    const words = description.split(/\s+/).filter(Boolean)
    const brief = words.slice(0, 24).join(' ')
    const excerpt = brief.slice(0, 345) + (words.length > 24 || brief.length > 345 ? '…' : '')
    return [{ id: articleId(publisher, url), url, publishedAt: new Date(published).toISOString(), title, excerpt,
      ...(publisher.type === 'preprint' && description ? { abstract: description.slice(0, 2200) } : {}) }]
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
    const interval = publisher.type === 'preprint' ? 3600 : 300
    const options: RequestInit & { next: { revalidate: number } } = {
      headers: { accept: 'application/atom+xml, application/rss+xml, application/xml' }, redirect: 'error',
      signal: AbortSignal.timeout(7000), next: { revalidate: interval },
    }
    const response = await fetch(publisher.rss, options)
    if (!response.ok) throw new Error('RSS unavailable')
    const fresh = parseFeed(publisher, await response.text())
    if (!fresh.length) throw new Error('RSS contains no articles')
    const articles = [...new Map([...previous, ...fresh].map(item => [item.id, item])).values()]
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 250)
    await saveArchive(publisher, articles).catch(() => undefined)
    return { articles, expires: Date.now() + interval * 1000, unavailable: false }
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
  return { ...item, source: publisher.name, type: publisher.type, topic: publisher.topic, favicon: publisher.origin + '/favicon.ico' }
}

export async function publicArticles() {
  const results = await Promise.all(publishers.map(publisherFeed))
  return {
    articles: results.flatMap((result, index) => result.articles.slice(0, 18).map(item => describe(publishers[index], item))),
    unavailable: publishers.filter((_, index) => results[index].unavailable).map(item => item.name),
  }
}

export async function publicArticle(id: string) {
  const target = /^([a-z-]{1,11})-[a-f0-9]{28}$/.exec(id)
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
    if (!story) continue
    return {
      kind: 'article' as const, url, title: story.title, source: story.source,
      capturedAt: new Date().toISOString(), publishedAt: story.publishedAt,
      originalDigest: createHash('sha256').update(JSON.stringify([story.title, story.publishedAt, story.excerpt])).digest('hex'),
    }
  }
}
