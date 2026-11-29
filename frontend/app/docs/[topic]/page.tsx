import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DocsArticle } from '@/components/docs-article'
import { docPages } from '@/locales/docs'

const topics = docPages.filter(page => page.slug !== 'overview')

type TopicProps = { params: Promise<{ topic: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return topics.map(page => ({ topic: page.slug }))
}

export async function generateMetadata({ params }: TopicProps): Promise<Metadata> {
  const { topic } = await params
  const page = topics.find(item => item.slug === topic)
  return page ? { title: page.title + ' | Glyphin Docs', description: page.description } : {}
}

export default async function TopicPage({ params }: TopicProps) {
  const { topic } = await params
  const page = topics.find(item => item.slug === topic)
  if (!page) notFound()
  return <DocsArticle page={page} />
}
