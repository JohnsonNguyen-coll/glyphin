import type { NewsItem } from './news'

export type NewsWindow = 'all' | '24h' | '7d' | '30d'
export type NewsDiscovery = { stories: NewsItem[]; unavailable: string[]; window: NewsWindow }

const day = 86_400_000
const windows = [
  { key: '24h', days: 1, pattern: /\b(?:today|hom nay|(?:last|past) 24 hours|24 gio qua)\b/g },
  { key: '7d', days: 7, pattern: /\b(?:this week|tuan nay|(?:last|past) (?:week|7 days)|7 ngay qua)\b/g },
  { key: '30d', days: 30, pattern: /\b(?:this month|thang nay|(?:last|past) (?:month|30 days)|30 ngay qua)\b/g },
] as const
const topics = [
  ['defi', 'decentralized finance', 'tai chinh phi tap trung', 'dex', 'lending', 'liquidity', 'yield', 'liquid staking', 'tvl', 'aave', 'uniswap', 'morpho', 'pancakeswap', 'curve', 'pendle'],
  ['governance', 'quan tri', 'proposal', 'proposals', 'de xuat', 'vote', 'voting', 'bieu quyet'],
  ['wallet', 'wallets', 'vi', 'custody', 'hardware wallet'],
] as const
const filler = new Set('a an the is are am was were to for of about in on with at and or how what which why do did does any anything i me my you your s find get give show tell look research update updates news latest recent highlights interesting notable happened happening new changed check should watch now crypto blockchain web3 market today week month days day not have ve voi cho cua trong tren va hay dang gi co nao duoc toi minh tim xem tin tuc moi nhat nay chu y noi bat tuan hom ngay thang gan qua the thi la biet lien quan'.split(' '))

function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

const hasPhrase = (text: string, phrase: string) => (' ' + text + ' ').includes(' ' + phrase + ' ')

export function discoverNews(question: string, stories: readonly NewsItem[], now = Date.now()): Omit<NewsDiscovery, 'unavailable'> {
  const query = normalize(question)
  const range = windows.find(({ pattern }) => query.replace(pattern, '') !== query)
  const text = windows.reduce<string>((rest, { pattern }) => rest.replace(pattern, ' '), query)
  const relatedTopics = topics.filter(topic => topic.some(term => hasPhrase(text, term)))
  const asksQuantum = /\b(?:quantum|luong tu|qubits?|pqc)\b/.test(text)
  const asksTechnology = /\b(?:technology|tech|cong nghe|artificial intelligence|ai|ha tang)\b/.test(text)
  const terms = [...new Set(text.split(' ').filter(term => term && !filler.has(term)))]
  const matches = stories.flatMap(story => {
    const published = Date.parse(story.publishedAt)
    if (!Number.isFinite(published) || published > now || (range && published < now - range.days * day)) return []
    const title = normalize(story.title)
    const details = normalize([story.source, story.summary].filter(Boolean).join(' '))
    const topicMatch = relatedTopics.some(topic => topic.some(term => hasPhrase(title, term) || hasPhrase(details, term)))
    const score = terms.reduce((total, term) => total + (hasPhrase(title, term) ? 3 : hasPhrase(details, term) ? 1 : 0), 0)
      + (topicMatch ? 2 : 0)
      + (asksQuantum && story.category === 'quantum' || asksTechnology && story.category === 'technology' ? 3 : 0)
    return (!terms.length || score > 0) ? [{ story, published, score }] : []
  })
  matches.sort((a, b) => range ? b.published - a.published || b.score - a.score : b.score - a.score || b.published - a.published)
  return { stories: matches.slice(0, 8).map(item => item.story), window: range?.key ?? 'all' }
}
