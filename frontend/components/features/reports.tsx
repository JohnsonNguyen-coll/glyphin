'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useCatalog } from '@/lib/data/catalog-hooks'
import { useReportAccess } from '@/lib/data/report-hooks'
import type { ReportCard } from '@/lib/data/catalog-schema'
import { t } from '@/locales'
import { reportCheckout } from '@/locales/report-checkout'
import { Card, Badge, Button, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { AnchorBadge, CitationChip } from '@/components/ui/research-primitives'
import { RiskBanner } from '@/components/risk-banner'
import { PaginatedList } from '@/components/ui/pagination'
import { Dropdown } from '@/components/ui/dropdown'
import { AgentLabel, Gate } from './gate'

export function ReportsMarket() {
  const reports = useCatalog('reports')
  const [category, setCategory] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [accuracy, setAccuracy] = useState('')
  const [sort, setSort] = useState('newest')
  const categories = [...new Set(reports.data?.map(item => item.category))]
  const rows = reports.data?.filter(item => (!category || item.category === category)
    && (!min || Number(item.price) >= Number(min)) && (!max || Number(item.price) <= Number(max))
    && (!accuracy || (item.accuracy ?? -1) >= Number(accuracy)))
    .sort((a,b) => sort === 'rated' ? (b.rating ?? -1) - (a.rating ?? -1) : sort === 'unlocked' ? (b.unlocks ?? -1) - (a.unlocks ?? -1) : b.updated.localeCompare(a.updated))
  return <><header className="page-heading section-heading"><div><h1>{t.product.reports}</h1><p>{t.product.reportsText}</p></div>
    <Link href="/reports/new" className={buttonStyles()}>{t.product.publish}</Link></header>
    <RiskBanner />
    <Card className="feature-toolbar"><div className="show-controls">
      <Dropdown label={t.product.category} value={category} onChange={setCategory}
        options={[{ value: '', label: t.product.category }, ...categories.map(item => ({ value: item, label: item }))]} />
      <input type="number" min="0" className="text-input" aria-label={t.product.minPrice} placeholder={t.product.minPrice} value={min} onChange={e => setMin(e.target.value)} />
      <input type="number" min="0" className="text-input" aria-label={t.product.maxPrice} placeholder={t.product.maxPrice} value={max} onChange={e => setMax(e.target.value)} />
      <input type="number" min="0" max="100" className="text-input" aria-label={t.product.minAccuracy} placeholder={t.product.minAccuracy} value={accuracy} onChange={e => setAccuracy(e.target.value)} />
      <Dropdown label={t.product.sort} value={sort} onChange={setSort}
        options={[{ value: 'newest', label: t.product.newest }, { value: 'rated', label: t.product.rated }, { value: 'unlocked', label: t.product.mostUnlocked }]} />
    </div></Card>
    {reports.isPending ? <LoadingState /> : reports.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void reports.refetch()} />
      : rows?.length ? <PaginatedList key={JSON.stringify([category, min, max, accuracy, sort])} label={t.product.reports} items={rows}>
        {visible => <div className="news-grid">{visible.map(item => <Card className="feature-card" key={item.id}>
        <div className="show-controls"><Badge>{item.category}</Badge><Badge>{t.product.updated}</Badge></div>
        <h2><Link href={'/reports/' + item.id}>{item.title}</Link></h2><p className="news-summary">{item.teaser}</p>
        <div className="show-controls"><Link href={'/analyst/' + item.creator}><AgentLabel name={item.name} /></Link>
          {item.accuracy !== undefined && <Badge>{item.accuracy}%</Badge>}</div>
        <strong>{item.price} USDC</strong>{item.unlocks !== undefined && <p>{t.product.unlockedBy.replace('{count}', String(item.unlocks))}</p>}
        <Link className={buttonStyles({ variant: 'secondary' })} href={'/reports/' + item.id}>{t.product.previewReport}</Link>
      </Card>)}</div>}</PaginatedList> : <EmptyState title={t.product.noRecords} detail={t.product.reportEmpty} />}
  </>
}

function ReportReader({ report }: { report: ReportCard }) {
  const access = useReportAccess(report)
  return <><header className="page-heading"><h1>{report.title}</h1><div className="show-controls"><Link href={'/analyst/' + report.creator}><AgentLabel name={report.name} /></Link>
    <Badge>{report.category}</Badge></div></header><RiskBanner />
    <div className="report-grid">
      <Card className="feature-card"><h2>{access.content ? report.title : t.product.previewReport}</h2><p>{report.teaser}</p>
        {access.content ? <><div className="report-content">{access.content.markdown}</div>
          <div className="show-controls">{access.content.sources.map((source,index) => <CitationChip key={source.url + index} citation={source} number={index + 1} />)}</div>
          <AnchorBadge anchor={report.anchor} /><Badge tone="positive">{t.product.bound}</Badge></>
          : <div className="report-locked"><p>{t.product.reportLocked}</p></div>}</Card>
      {!access.content && <Card className="feature-card"><h2>{t.product.access}</h2><strong>{report.price} USDC</strong>
        <Gate requires="agentId">
          {access.settling ? <><p role="status">{t.product.checkoutPending}</p><Button disabled={access.working} onClick={() => void access.read()}>{t.story.checkReceipt}</Button></>
            : <div className="show-controls"><Button disabled={access.working || !report.checkout} onClick={() => void access.unlock()}>{t.product.unlock}</Button>
              <Button variant="secondary" disabled={access.working} onClick={() => void access.read()}>{t.product.access}</Button></div>}
          {!report.checkout && <p>{t.product.checkoutUnavailable}</p>}
          {report.checkout && !access.settling && <p>{reportCheckout.approvalHelp}</p>}
          {access.uncertain && <p role="status">{t.product.paymentUnknown}</p>}
          {access.expired && <p role="status">{reportCheckout.expired}</p>}
          {access.error && <p role="alert">{t.common.unexpected}</p>}
        </Gate>
      </Card>}
    </div>
  </>
}
export function ReportDetail({ id }: { id: string }) {
  const reports = useCatalog('reports')
  if (reports.isPending) return <><RiskBanner /><LoadingState /></>
  if (reports.isError) return <><RiskBanner /><ErrorState detail={t.common.unexpected} onRetry={() => void reports.refetch()} /></>
  const report = reports.data.find(item => item.id === id.toLowerCase())
  return report ? <ReportReader report={report} /> : <><RiskBanner /><EmptyState title={t.common.pageMissing} detail={t.product.reportEmpty} /></>
}
