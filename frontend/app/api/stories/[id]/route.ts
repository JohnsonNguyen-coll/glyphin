import { getStory } from '../../../../../backend/research/news'
import { getResearchIndex } from '@/lib/data/research-index'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { tracking } = await getResearchIndex()
    const story = await getStory(id, tracking)
    return story ? Response.json(story) : new Response(null, { status: 404 })
  } catch { return new Response(null, { status: 503 }) }
}
