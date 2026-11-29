'use client'

import Link from 'next/link'
import { useCollection } from '@/lib/data/hooks'
import { useSavedBriefs } from '@/lib/data/briefs'
import { workspacePath } from '@/lib/data/research-task'
import { t } from '@/locales'
import { buttonStyles, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { RiskBanner } from '@/components/risk-banner'
import { PaginatedList } from '@/components/ui/pagination'
import { landing } from '@/locales/landing'

export function CollectionView({ section }: { section: keyof typeof t.sections }) {
  const collection = useCollection(section)
  const briefs = useSavedBriefs()
  const result = section === 'research' ? briefs : collection
  const tasks = new Map(briefs.data?.flatMap(record => record.task ? [[record.id, record.task] as const] : []))
  const copy = t.sections[section]
  return <><header className="page-heading"><h1>{copy.title}</h1><p>{copy.subtitle}</p></header>
    {section === 'reports' && <RiskBanner />}
    <Card>{result.isPending ? <LoadingState /> : result.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void result.refetch()} />
      : result.data.length ? <PaginatedList label={copy.title} items={result.data} size={8}>{visible => <ul className="collection-list">{visible.map(record => {
        const task = section === 'research' ? tasks.get(record.id) : undefined
        return <li key={record.id}>{task ? <Link className="story-link" href={workspacePath(task.id, task.contract)}>{record.title}</Link> : record.title}</li>
      })}</ul>}</PaginatedList>
        : <EmptyState title={copy.empty} detail={copy.detail} action={section === 'research'
          ? <Link className={buttonStyles({ variant: 'secondary' })} href="/feed">{landing.browseFeed}</Link> : undefined} />}</Card></>
}
