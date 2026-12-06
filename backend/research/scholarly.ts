import { z } from 'zod'
import type { AgentEvidence } from './agent-source'

const works = z.object({ results: z.array(z.object({
  id: z.string().regex(/^https:\/\/openalex\.org\/W\d+$/),
  doi: z.string().regex(/^https:\/\/doi\.org\/10\.\d{4,9}\/[^\s]+$/).nullable().catch(null),
  title: z.string().min(1).max(500),
  type: z.enum(['article', 'review', 'preprint', 'conference-paper', 'software-paper', 'standard']),
  publication_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().catch(null),
  is_retracted: z.literal(false),
  abstract_inverted_index: z.record(z.array(z.number().int().nonnegative())).nullable().catch(null),
  primary_location: z.object({ source: z.object({ display_name: z.string().max(160) }).nullable() }).nullable().catch(null),
}).nullable().catch(null)) })

const academicIntent = /\b(?:papers?|preprints?|stud(?:y|ies)|arxiv|doi|peer[ -]review|quantum|qubits?|llms?|machine learning|benchmark|research literature)\b|bài báo|bài nghiên cứu|công trình|lượng tử|sửa lỗi|học máy|mô hình ngôn ngữ/iu

export const wantsScholarlyEvidence = (question: string) => academicIntent.test(question)

export function scholarlyQuery(question: string) {
  const title = question.match(/[“"]([^”"]{12,})[”"]/)?.[1]
  return (title || question)
    .replace(/sửa lỗi lượng tử|hiệu chỉnh lỗi lượng tử|sửa lỗi (?:trong |cho )?(?:hệ thống |máy tính )lượng tử/giu, 'quantum error correction')
    .replace(/máy tính lượng tử|điện toán lượng tử/giu, 'quantum computing')
    .replace(/mật mã hậu lượng tử/giu, 'post-quantum cryptography')
    .replace(/lượng tử/giu, 'quantum')
    .replace(/\b(?:find|show me|what are|what do|how does|compare|give me|papers?|studies|preprints?|recent|latest|published|say|about|on|evidence)\b|bài báo|bài nghiên cứu|tìm(?: giúp tôi)?|nghiên cứu|gần đây|mới nhất|về|nào/giu, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 240)
}

export function abstractText(index: Record<string, number[]> | null) {
  if (!index) return ''
  const words: string[] = []
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) {
      if (position < 320) words[position] = word
    }
  }
  return words.join(' ').trim().slice(0, 2000)
}

export async function researchWorks(question: string, signal: AbortSignal): Promise<AgentEvidence> {
  const search = scholarlyQuery(question)
  if (search.length < 3) return { sources: [], findings: [] }
  const url = new URL('https://api.openalex.org/works')
  const filters = ['type:article|review|preprint|conference-paper|software-paper|standard', 'is_retracted:false']
  const recent = /\b(?:recent|latest)\b|gần đây|mới nhất/iu.test(question)
  if (recent) filters.push('from_publication_date:' + new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10))
  url.search = new URLSearchParams({ search, filter: filters.join(','), per_page: '4',
    select: 'id,doi,title,type,publication_date,is_retracted,abstract_inverted_index,primary_location' }).toString()
  const key = process.env.GLYPHIN_OPENALEX_API_KEY?.trim()
  if (key) url.searchParams.set('api_key', key)
  try {
    const options: RequestInit & { next: { revalidate: number } } = {
      signal: AbortSignal.any([signal, AbortSignal.timeout(5500)]), redirect: 'error', next: { revalidate: 900 },
    }
    const response = await fetch(url, options)
    if (!response.ok) throw new Error('Scholarly lookup unavailable')
    const { results } = works.parse(await response.json())
    const sources = results.flatMap(work => {
      if (!work) return []
      const abstract = abstractText(work.abstract_inverted_index)
      const kind = work.type === 'preprint' ? 'Preprint' : 'Indexed ' + work.type
      const venue = work.primary_location?.source?.display_name
      return [{
        title: work.title, source: venue ? venue + ' via OpenAlex' : 'OpenAlex',
        url: work.doi ?? work.id, publishedAt: work.publication_date ?? undefined,
        text: kind + (venue ? ' · ' + venue : '') + '. ' + (abstract
          ? 'Abstract indexed by OpenAlex: ' + abstract : 'Bibliographic metadata only. No abstract was available.'),
      }]
    })
    return { sources, findings: recent ? ['OpenAlex search for recent papers used a 12-month publication window.'] : [] }
  } catch { return { sources: [], findings: ['The OpenAlex search could not be completed. Use the source excerpts that were available and disclose the coverage gap if relevant.'] } }
}
