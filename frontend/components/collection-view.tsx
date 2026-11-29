'use client'

import { useCollection } from '@/lib/data/hooks'
import { useSavedBriefs } from '@/lib/data/briefs'
import { t } from '@/lib/i18n'
import { buttonStyles, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { RiskBanner } from '@/components/risk-banner'

export function CollectionView({ section }: { section: keyof typeof t.sections }) {
  const collection = useCollection(section)
  const briefs = useSavedBriefs()
  const result = section === 'research' ? briefs : collection
  const copy = t.sections[section]
  const legacyHref = process.env.NEXT_PUBLIC_LEGACY_RESEARCH_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:5173/app/research' : undefined)
  return <><header className="page-heading"><h1>{copy.title}</h1><p>{copy.subtitle}</p></header>
    {section === 'reports' && <RiskBanner />}
    <Card>{result.isPending ? <LoadingState /> : result.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void result.refetch()} />
      : result.data.length ? <ul className="collection-list">{result.data.map(record => <li key={record.id}>{record.title}</li>)}</ul>
        : <EmptyState title={copy.empty} detail={copy.detail} action={section === 'research' && legacyHref
          ? <a className={buttonStyles({ variant: 'secondary' })} href={legacyHref}>{t.sections.research.action}</a> : undefined} />}</Card></>
}
