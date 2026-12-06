import { getResearchFeed, sources } from '../../../../backend/research/feed'
import { categories, getNewsPage } from '../../../../backend/research/news'
import { getResearchIndex } from '@/lib/data/research-index'
import type { FeedSnapshot } from '@/lib/data/types'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  if (!params.has('page')) {
    const snapshot: FeedSnapshot = await getResearchFeed()
    const status = !snapshot.stories.length && snapshot.unavailable.length === sources.length ? 503 : 200
    return Response.json(snapshot, { status })
  }
  const page = Number(params.get('page'))
  const category = params.get('category') || 'all'
  const sort = params.get('sort') || 'latest'
  if (!Number.isInteger(page) || page < 0 || page > 100 || !['all', ...categories].includes(category) || !['varied', 'latest', 'tracked'].includes(sort)) {
    return new Response(null, { status: 400 })
  }
  try {
    const data = await getResearchIndex()
    return Response.json(await getNewsPage({
      page, category, sort, text: (params.get('text') ?? '').slice(0, 200), source: params.get('source')?.slice(0, 100),
    }, data.tracking))
  } catch { return new Response(null, { status: 503 }) }
}
