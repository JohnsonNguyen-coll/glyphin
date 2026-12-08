'use client'

import Link from 'next/link'
import { useAnalyst, useCatalog } from '@/lib/data/catalog-hooks'
import { workspacePath } from '@/lib/data/research-task'
import { locale, t } from '@/locales'
import { AddressChip } from '@/components/ui/address-chip'
import { Badge, Card, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { Tabs } from '@/components/ui/overlays'
import { PaginatedList } from '@/components/ui/pagination'
import { AgentLabel } from './gate'

const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
export function AnalystDirectory() {
  const query = useCatalog('analysts')
  return <section className="analyst-directory"><header className="page-heading analyst-directory-heading"><h1>{t.product.analysts}</h1><p>{t.product.analystsText}</p></header>
    {query.isPending ? <LoadingState /> : query.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void query.refetch()} />
      : query.data.length ? <PaginatedList label={t.product.analysts} items={query.data}>{visible => <div className="news-grid">{visible.map(item => <Card key={item.address} className="feature-card analyst-directory-card">
        <Link className="story-link" href={'/app/analyst/' + item.address}><AgentLabel name={item.name} /></Link><AddressChip address={item.address} />
        </Card>)}</div>}</PaginatedList> : <div className="analyst-directory-empty"><EmptyState title={t.product.noAnalysts} detail={t.product.noAnalystsDetail}
          action={<Link href="/app/reports" className={buttonStyles({ variant: 'secondary' })}>{t.product.browseReports}</Link>} /></div>}</section>
}

export function AnalystProfileView({ address }: { address: string }) {
  const query = useAnalyst(address)
  const reports = useCatalog('reports')
  const tasks = useCatalog('tasks')
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState detail={t.common.unexpected} onRetry={() => void query.refetch()} />
  if (!query.data) return <EmptyState title={t.product.analystMissing} detail={t.product.noRecords} />
  const profile = query.data
  const author = profile.address.toLowerCase()
  const published = reports.data?.filter(item => item.creator.toLowerCase() === author)
  const publicTasks = tasks.data?.filter(item => item.owner.toLowerCase() === author)
  const noData = <p>{t.product.noRecords}</p>
  return <><header className="page-heading analyst-heading">
    <span className="profile-avatar" aria-hidden style={{ background: `linear-gradient(${parseInt(address.slice(2,6),16) % 360}deg,var(--primary),var(--accent))` }} />
    <div><h1>{profile.name ?? t.wallet.verified}</h1><div className="show-controls"><AddressChip address={profile.address} />
      {profile.joined && <p>{t.product.joined} · {fmt.format(new Date(profile.joined))}</p>}</div></div></header>
    <Card className="feature-card"><Tabs label={t.product.analysts} items={[
      { id: 'reports', label: t.nav.reports, content: reports.isPending ? <LoadingState />
        : reports.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void reports.refetch()} />
        : published?.length ? <ul>{published.map(item => <li key={item.id}><Link className="story-link" href={'/app/reports/' + item.id}>{item.title}</Link></li>)}</ul> : noData },
      { id: 'tasks', label: t.product.publicTasks, content: tasks.isPending ? <LoadingState />
        : tasks.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void tasks.refetch()} />
        : publicTasks?.length ? <ul>{publicTasks.map(item => <li key={item.id}><Link className="story-link" href={workspacePath(item.id, item.contract)}>{item.title ?? t.story.taskLabel.replace('{id}', item.id)}</Link></li>)}</ul> : noData },
      ...(profile.badges?.length ? [{ id:'badges',label:t.product.badges,content: <div className="show-controls">{profile.badges.map(badge => <Badge key={badge}>{badge}</Badge>)}</div> }] : []),
    ]} /></Card>
  </>
}
