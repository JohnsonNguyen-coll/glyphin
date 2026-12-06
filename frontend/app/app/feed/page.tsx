import { FeedView } from '@/components/feed-view'
import { categories } from '../../../../backend/research/news'

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ category?: string | string[] }> }) {
  const { category } = await searchParams
  const topic = categories.find(item => item === category) ?? 'all'
  return <FeedView key={topic} initialCategory={topic} />
}
