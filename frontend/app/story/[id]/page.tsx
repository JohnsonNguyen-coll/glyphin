import { StoryView } from '@/components/story-view'

export default async function StoryPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ assign?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  return <StoryView id={id} focusAssignment={query.assign === '1'} />
}
