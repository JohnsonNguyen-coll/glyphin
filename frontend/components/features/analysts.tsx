'use client'

import Link from 'next/link'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts'
import { useAnalyst, useCatalog } from '@/lib/data/catalog-hooks'
import { locale, t } from '@/locales'
import { hypothesisCopy } from '@/locales/hypothesis'
import { AddressChip } from '@/components/ui/address-chip'
import { Badge, Card, DataTable, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { MetricStat } from '@/components/ui/feedback'
import { ProgressBar } from '@/components/ui/research-primitives'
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
        <MetricStat value={item.accuracy} label={t.product.accuracy} /></Card>)}</div>}</PaginatedList> : <div className="analyst-directory-empty"><EmptyState title={t.product.noAnalysts} detail={t.product.noAnalystsDetail}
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
  const metrics = [[t.product.resolved,profile.resolved],[t.product.accuracy,profile.accuracy],
    [hypothesisCopy.pendingCount,profile.pendingHypotheses],[t.product.activeTasks,profile.active],[t.product.reportCount,profile.reports],[t.product.followers,profile.followers]] as const
  const noData = <p>{t.product.noRecords}</p>
  return <><header className="page-heading analyst-heading">
    <span className="profile-avatar" aria-hidden style={{ background: `linear-gradient(${parseInt(address.slice(2,6),16) % 360}deg,var(--primary),var(--accent))` }} />
    <div><h1>{profile.name ?? t.wallet.verified}</h1><div className="show-controls"><AddressChip address={profile.address} />
      {profile.joined && <p>{t.product.joined} · {fmt.format(new Date(profile.joined))}</p>}</div></div></header>
    <div className="analyst-metrics">{metrics.map(([label,value]) => <Card key={label}><MetricStat label={label} value={value} /></Card>)}</div>
    <Card className="feature-card"><Tabs label={t.product.analysts} items={[
      { id:'overview',label:t.product.overview,content:<div className="report-grid">
        <section><h2>{t.product.accuracyHistory}</h2>{profile.history?.length ? <div className="profile-chart"><ResponsiveContainer>
          <LineChart data={profile.history.map(item => ({ ...item, date: fmt.format(new Date(item.date)) }))}><CartesianGrid stroke="var(--border)" /><XAxis dataKey="date" /><YAxis domain={[0,100]} /><ChartTooltip /><Line dataKey="accuracy" stroke="var(--accent)" /></LineChart>
        </ResponsiveContainer></div> : noData}</section>
        <section><h2>{t.product.outcomes}</h2>{profile.outcomes?.length ? <div className="profile-chart"><ResponsiveContainer>
          <BarChart data={profile.outcomes.map(item => ({ ...item, result: t.product.taskStatus[item.result] }))}><XAxis dataKey="result" /><YAxis /><ChartTooltip /><Bar dataKey="count" fill="var(--accent)" /></BarChart>
        </ResponsiveContainer></div> : noData}</section></div> },
      { id:'hypotheses',label:t.product.hypotheses,content:profile.hypotheses?.length ? <DataTable label={t.product.hypotheses} rows={profile.hypotheses} pageSize={8} rowKey={row => row.taskId ?? row.claim + row.deadline}
        columns={[
          { key:'claim', label:t.product.hypothesis, render:row => row.claim },
          { key:'deadline',label:t.product.deadline,render:row => fmt.format(new Date(row.deadline)) },
          { key:'result',label:t.product.result,render:row => <Badge>{row.result === 'active' ? hypothesisCopy.pending : t.product.taskStatus[row.result]}</Badge> },
          { key:'evidence',label:t.product.evidence,render:row => row.taskId ? <Link className="story-link" href={'/app/research/' + row.taskId}>{t.story.taskLabel.replace('{id}', row.taskId)}</Link>
            : row.evidence ? <a className="story-link" href={row.evidence} target="_blank" rel="noreferrer">{t.product.readSource}</a> : '—' },
        ]} /> : noData },
      { id:'reports',label:t.nav.reports,content:reports.isPending ? <LoadingState /> : reports.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void reports.refetch()} /> : reports.data.some(item => item.creator.toLowerCase() === address.toLowerCase()) ? <ul>{reports.data.filter(item => item.creator.toLowerCase() === address.toLowerCase()).map(item => <li key={item.id}><Link className="story-link" href={'/app/reports/' + item.id}>{item.title}</Link></li>)}</ul> : noData },
      { id:'tasks',label:t.product.activeTasks,content:tasks.isPending ? <LoadingState /> : tasks.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void tasks.refetch()} /> : tasks.data.some(item => item.owner.toLowerCase() === address.toLowerCase() && item.status === 'active') ? <ul>{tasks.data.filter(item => item.owner.toLowerCase() === address.toLowerCase() && item.status === 'active').map(item => <li key={item.id}><Link className="story-link" href={'/app/research/' + item.id}>{item.title ?? t.story.taskLabel.replace('{id}',item.id)}</Link></li>)}</ul> : noData },
      { id:'badges',label:t.product.badges,content:profile.badges?.length ? <div className="show-controls">{profile.badges.map(badge => <Badge key={badge}>{badge}</Badge>)}</div> : noData },
    ]} /></Card>
    <Card className="feature-card"><h2>{t.product.nextTier}</h2><p>{profile.tier ?? t.product.noRecords}</p>
      {profile.nextTier && profile.threshold !== undefined && profile.accuracy !== undefined && <ProgressBar label={profile.nextTier} value={profile.accuracy} max={profile.threshold} />}</Card>
  </>
}
