import { getResearchFeed, sources } from '../../../../backend/research/feed'
import type { FeedSnapshot } from '@/lib/data/types'

export async function GET() {
  const snapshot: FeedSnapshot = await getResearchFeed()
  const status = !snapshot.stories.length && snapshot.unavailable.length === sources.length ? 503 : 200
  return Response.json(snapshot, { status })
}
