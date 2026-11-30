'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useCatalog } from '@/lib/data/catalog-hooks'
import { useReportAccess } from '@/lib/data/report-hooks'
import type { ReportCard } from '@/lib/data/catalog-schema'
import { locale, t } from '@/locales'
import { reportCheckout } from '@/locales/report-checkout'
import { reportSamples } from '@/locales/report-samples'
import { Card, Badge, Button, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { AnchorBadge, CitationChip } from '@/components/ui/research-primitives'
import { RiskBanner } from '@/components/risk-banner'
import { PaginatedList } from '@/components/ui/pagination'
import { Dropdown } from '@/components/ui/dropdown'
import { Drawer } from '@/components/ui/overlays'
import { AgentLabel, Gate } from './gate'

const published = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

function ReportPrice({ report }: { report: ReportCard }) {
  const days = report.accessDays
  const duration = days === 1 ? reportCheckout.day : days && reportCheckout.days.replace('{days}', String(days))
  return <div className="report-card-price">
    <strong className="report-price">{report.price} <span>USDC / {reportCheckout.unlockUnit}</span></strong>
    {duration && <span>{duration}</span>}
    {!report.checkout && <span>{t.product.checkoutUnavailable}</span>}
  </div>
}

function ReportListing({ item }: { item: ReportCard }) {
  const href = '/app/reports/' + item.id
  const author = item.name || `${item.creator.slice(0, 6)}…${item.creator.slice(-4)}`
  return <article className="report-list-card">
    <div className="report-card-meta">
      <span className="report-category">{item.category}</span>
      <time dateTime={item.updated}>{published.format(new Date(item.updated))}</time>
    </div>
    <div className="report-list-copy"><h3><Link href={href}>{item.title}</Link></h3><p>{item.teaser}</p></div>
    <div className="report-card-author">
      <Link href={'/app/analyst/' + item.creator}>{author}</Link>
      {item.accuracy !== undefined && <span>{t.product.reportAccuracy} <strong>{item.accuracy}%</strong></span>}
      {item.unlocks !== undefined && <span>{t.product.unlockedBy.replace('{count}', String(item.unlocks))}</span>}
    </div>
    <div className="report-card-footer">
      <ReportPrice report={item} />
      <Link className={buttonStyles({ variant: 'secondary' })} href={href}>{t.product.previewReport}</Link>
    </div>
  </article>
}

function SampleReports() {
  return <section className="report-samples" aria-labelledby="report-sample-title">
    <h2 id="report-sample-title">{reportSamples.title}</h2>
    <p>{reportSamples.description}</p>
    <div className="report-list">
      {reportSamples.items.map(item => <article className="report-list-card" key={item.title}>
        <div className="report-card-meta"><span className="report-category">{item.category}</span></div>
        <div className="report-list-copy">
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
        </div>
        <div className="report-card-footer"><strong className="report-price">{reportSamples.free}</strong>
          <Drawer title={item.title} description={item.summary}
            trigger={<Button variant="secondary" aria-label={`${reportSamples.read}: ${item.title}`}>{reportSamples.read}</Button>}>
            <div className="report-sample-content">
              <section><h3>{reportSamples.findings}</h3><p>{item.finding}</p></section>
              <section><h3>{reportSamples.nextCheck}</h3><p>{item.next}</p></section>
              <a href={item.source.url} target="_blank" rel="noreferrer">{item.source.label}</a>
            </div>
          </Drawer>
        </div>
      </article>)}
    </div>
  </section>
}

export function ReportsMarket() {
  const reports = useCatalog('reports')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [accuracy, setAccuracy] = useState('')
  const [sort, setSort] = useState('newest')
  const categories = [...new Set(reports.data?.map(item => item.category))]
  const query = search.trim().toLocaleLowerCase(locale)
  const rows = reports.data?.filter(item => (!query || [item.title, item.teaser, item.category, item.name, item.creator].some(value => value?.toLocaleLowerCase(locale).includes(query)))
    && (!category || item.category === category)
    && (!min || Number(item.price) >= Number(min)) && (!max || Number(item.price) <= Number(max))
    && (!accuracy || (item.accuracy ?? -1) >= Number(accuracy)))
    .sort((a,b) => sort === 'rated' ? (b.rating ?? -1) - (a.rating ?? -1) : sort === 'unlocked' ? (b.unlocks ?? -1) - (a.unlocks ?? -1) : Date.parse(b.updated) - Date.parse(a.updated))
  return <div className="reports-market">
    <header className="page-heading section-heading reports-market-heading">
      <div><h1>{t.product.reports}</h1><p>{t.product.reportsText}</p></div>
      <div className="show-controls">
        <Link href="#report-sample-title" className={buttonStyles()}>{reportSamples.browse}</Link>
        <Link href="/app/reports/new" className={buttonStyles({ variant: 'secondary' })}>{t.product.publish}</Link>
      </div>
    </header>
    <section className="reports-library" aria-labelledby="report-library-title">
      <h2 id="report-library-title">{t.product.reportLibrary}</h2>
      {!!reports.data?.length && <div className="report-catalog-controls">
        <div className="workflow-filters">
          <label>{t.product.searchReports}<input type="search" className="text-input" value={search} onChange={e => setSearch(e.target.value)} placeholder={t.product.reportSearchPlaceholder} /></label>
          <div><span>{t.product.category}</span><Dropdown label={t.product.category} value={category} onChange={setCategory}
            options={[{ value: '', label: t.product.allCategories }, ...categories.map(item => ({ value: item, label: item }))]} /></div>
          <div><span>{t.product.sort}</span><Dropdown label={t.product.sort} value={sort} onChange={setSort}
            options={[{ value: 'newest', label: t.product.newest }, { value: 'rated', label: t.product.rated }, { value: 'unlocked', label: t.product.mostUnlocked }]} /></div>
        </div>
        <details className="report-more-filters"><summary>{t.product.reportFilters}</summary><div className="workflow-filters">
          <label>{t.product.minPrice} (USDC)<input type="number" min="0" className="text-input" value={min} onChange={e => setMin(e.target.value)} /></label>
          <label>{t.product.maxPrice} (USDC)<input type="number" min="0" className="text-input" value={max} onChange={e => setMax(e.target.value)} /></label>
          <label>{t.product.minAccuracy} (%)<input type="number" min="0" max="100" className="text-input" value={accuracy} onChange={e => setAccuracy(e.target.value)} /></label>
        </div></details>
      </div>}
      {reports.isPending ? <LoadingState /> : reports.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void reports.refetch()} />
        : rows?.length ? <PaginatedList key={JSON.stringify([query, category, min, max, accuracy, sort])} label={t.product.reportLibrary} items={rows}>
          {visible => <div className="report-list">{visible.map(item => <ReportListing key={item.id} item={item} />)}</div>}
        </PaginatedList> : reports.data.length ? <EmptyState title={t.product.reportEmpty} detail={t.product.tryDifferentFilters}
          action={<Button variant="secondary" onClick={() => { setSearch(''); setCategory(''); setMin(''); setMax(''); setAccuracy('') }}>{t.product.clearFilters}</Button>} />
          : <p className="report-market-empty">{t.product.noReports}</p>}
    </section>
    <SampleReports />
    <section className="report-creator" aria-labelledby="report-creator-title">
      <div><h2 id="report-creator-title">{t.product.reportCreatorTitle}</h2><p>{t.product.reportCreatorDetail}</p></div>
      <Link href="/docs/reports" className={buttonStyles({ variant: 'secondary' })}>{t.product.reportGuide}</Link>
    </section>
  </div>
}

function ReportReader({ report }: { report: ReportCard }) {
  const access = useReportAccess(report)
  return <><header className="page-heading report-reader-heading"><Link className="report-back" href="/app/reports">{t.product.backToReports}</Link>
    <div className="report-card-meta"><span className="report-category">{report.category}</span><time dateTime={report.updated}>{published.format(new Date(report.updated))}</time></div>
    <h1>{report.title}</h1><Link href={'/app/analyst/' + report.creator}><AgentLabel name={report.name} /></Link></header><RiskBanner />
    <div className="report-grid">
      <Card className="feature-card report-reading"><h2>{access.content ? t.product.readReport : t.product.previewReport}</h2><p>{report.teaser}</p>
        {access.content ? <><div className="report-content">{access.content.markdown}</div>
          <div className="show-controls">{access.content.sources.map((source,index) => <CitationChip key={source.url + index} citation={source} number={index + 1} />)}</div>
          <AnchorBadge anchor={report.anchor} /><Badge tone="positive">{t.product.bound}</Badge></>
          : <div className="report-locked"><p>{t.product.reportLocked}</p></div>}</Card>
      {!access.content && <Card className="feature-card report-access"><h2>{t.product.access}</h2><ReportPrice report={report} />
        {report.checkout && <p>{reportCheckout.paymentHelp}</p>}
        <Gate requires="agentId">
          {access.settling ? <><p role="status">{t.product.checkoutPending}</p><Button disabled={access.working} onClick={() => void access.read()}>{t.story.checkReceipt}</Button></>
            : <div className="show-controls"><Button disabled={access.working || !report.checkout} onClick={() => void access.unlock()}>{t.product.unlock}</Button>
              <Button variant="secondary" disabled={access.working} onClick={() => void access.read()}>{t.product.readReport}</Button></div>}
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
  return report ? <ReportReader report={report} /> : <EmptyState title={t.common.pageMissing} detail={t.product.reportMissing}
    action={<Link href="/app/reports" className={buttonStyles({ variant: 'secondary' })}>{t.product.backToReports}</Link>} />
}
