import type { Metadata } from 'next'
import { DocsArticle } from '@/components/docs-article'
import { docPages } from '@/locales/docs'

const overview = docPages[0]

export const metadata: Metadata = { title: overview.title, description: overview.description }

export default function DocsPage() {
  return <DocsArticle page={overview} />
}
