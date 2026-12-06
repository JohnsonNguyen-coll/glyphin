'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import type { NewsItem } from '../../backend/research/news'
import type { Story } from '@/lib/data/types'
import { useMetrics, useNewsPage } from '@/lib/data/feed-hooks'
import { locale, t } from '@/locales'
import { Badge, Button, buttonStyles, Card, Chip, EmptyState, ErrorState, Skeleton, type Column } from '@/components/ui/primitives'
import { MetricStat } from '@/components/ui/feedback'
import { useStoryTrack } from '@/components/story-track'
import { Onboarding } from '@/components/features/onboarding'
import { Pagination } from '@/components/ui/pagination'
import { Dropdown } from '@/components/ui/dropdown'
import { WaterSurface } from '@/components/water-surface'

const formatDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const relativeTime = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
const numbers = new Intl.NumberFormat(locale)

export const storyColumns: Column<Story>[] = [
  { key: 'topic', label: t.feed.topic, render: story => <a className="story-link" href={story.url} target="_blank" rel="noreferrer">{story.title}</a>,
    compare: (a, b) => a.title.localeCompare(b.title, locale) },
  { key: 'source', label: t.feed.source, render: story => <span className="table-source">{story.source}</span>, compare: (a, b) => a.source.localeCompare(b.source, locale) },
  { key: 'date', label: t.feed.published, render: story => <time dateTime={story.publishedAt}>{formatDate.format(new Date(story.publishedAt))}</time>,
    compare: (a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) },
]

function relativeDate(published: string) {
  const minutes = Math.round((Date.parse(published) - Date.now()) / 60_000)
  if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  return Math.abs(hours) < 24 ? relativeTime.format(hours, 'hour') : relativeTime.format(Math.round(hours / 24), 'day')
}

function NewsCard({ story, onTrack, checking }: { story: NewsItem; onTrack: () => void; checking: boolean }) {
  const [failedIcon, setFailedIcon] = useState(false)
  return <article className="news-card" data-category={story.category}>
    <div className="news-meta">
      <div className="news-source">
        <span className="source-icon" aria-hidden="true">{failedIcon ? story.source.charAt(0)
          : <img src={story.favicon} alt="" width="20" height="20" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedIcon(true)} />}</span>
        <span>{story.source}</span>
      </div>
      <time dateTime={story.publishedAt} title={formatDate.format(new Date(story.publishedAt))}>{relativeDate(story.publishedAt)}</time>
    </div>
    <div className="news-tags"><Badge>{t.home.categories[story.category]}</Badge><span>{t.home.types[story.type]}</span></div>
    <h3><Link className="story-link" href={'/app/story/' + story.id}>{story.title}</Link></h3>
    {story.summary && <>
      <p className="news-summary">{story.summary}</p>
      <div className="news-caption">{story.summarizedByAI ? t.home.summarized : story.type === 'preprint' ? t.home.paperExcerpt : t.home.excerpt}</div>
    </>}
    <div className="news-actions"><a className={buttonStyles({ variant: 'secondary', className: 'feed-source-button' })} href={story.url} target="_blank" rel="noreferrer">{story.type === 'preprint' ? t.home.readPaper : t.home.read}</a>
      <Button onClick={onTrack} disabled={checking}>{t.tracking.track}</Button></div>
    {story.tracking !== null && <div className="news-foot">{t.home.trackingCount.replace('{count}', numbers.format(story.tracking))}</div>}
  </article>
}

function NewsSkeleton() {
  return <Card className="news-skeleton"><Skeleton className="h-5 w-2/5" /><Skeleton className="h-8 w-full" /><Skeleton className="h-5 w-4/5" /><Skeleton className="h-9 w-1/2" /></Card>
}

function MetricStrip() {
  const metrics = useMetrics()
  const keys = Object.keys(t.home.metrics) as (keyof typeof t.home.metrics)[]
  if (!metrics.isPending && !keys.some(key => metrics.data?.[key] != null)) return null
  return <section className="home-metrics feed-metrics" aria-label={t.home.metricsLabel}>
    {keys.map(key => <Card key={key}>{metrics.isPending
      ? <div role="status"><span className="sr-only">{t.home.metrics[key]} {t.common.loading}</span><Skeleton className="h-12 w-24" /></div>
      : <MetricStat label={t.home.metrics[key]} value={metrics.data?.[key] ?? undefined} />}</Card>)}
  </section>
}

export function FeedView({ initialCategory }: { initialCategory: string }) {
  const [category, setCategory] = useState(initialCategory)
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('varied')
  const [source, setSource] = useState('')
  const [page, setPage] = useState(0)
  const gate = useStoryTrack()
  const feed = useNewsPage({ category, text: filter, sort, source }, page)
  const heading = useRef<HTMLHeadingElement>(null)
  const reducedMotion = useReducedMotion()
  const items = feed.data?.stories ?? []
  const leadCount = page === 0 && (items.length >= 4 || feed.isPending) ? 2 : 0
  const sourceNames = feed.data?.sources ?? (source ? [source] : [])
  const hasNextPage = feed.data?.nextPage != null

  useEffect(() => {
    if (text === filter) return
    const timer = window.setTimeout(() => { setFilter(text); setPage(0) }, 250)
    return () => window.clearTimeout(timer)
  }, [text, filter])

  function changePage(index: number) {
    setPage(index)
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start' })
  }

  function changeTopic(key: string) {
    if (category === key) return
    setCategory(key)
    setSource('')
    setPage(0)
    const url = new URL(window.location.href)
    if (key === 'all') url.searchParams.delete('category')
    else url.searchParams.set('category', key)
    window.history.replaceState(null, '', url)
  }

  function storyCard(story: NewsItem) {
    return <NewsCard key={story.id} story={story} checking={gate.checking} onTrack={() => void gate.track(story.id)} />
  }

  return <motion.div initial={reducedMotion ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24 }}>
    <header className="workspace-feed-head feed-masthead">
      <WaterSurface variant="feed" />
      <div><h1>{t.feed.title}</h1><p>{t.feed.subtitle}</p></div>
      <Link className={buttonStyles({ className: 'feed-ask-button' })} href="/app/research">{t.home.askAgent}</Link>
    </header>
    <MetricStrip />
    <Onboarding />
    <section className="home-feed" id="feed-results" aria-labelledby="feed-title">
      <div className="feed-section-heading"><h2 id="feed-title" ref={heading} tabIndex={-1}>{t.feed.latest}</h2>
        {!!feed.data?.sources.length && <span>{t.home.sourceCount.replace('{count}', numbers.format(feed.data.sources.length))}</span>}</div>
      <div className="sticky-filters feed-toolbar"><div className="chips" role="group" aria-label={t.home.filterLabel}>
        {Object.entries(t.home.categories).map(([key, label]) => <Chip key={key} pressed={category === key}
          onClick={() => changeTopic(key)}>{label}</Chip>)}
      </div><div className="filter-fields">
        <input type="search" className="text-input" aria-label={t.feed.search} placeholder={t.feed.search} value={text} maxLength={200} onChange={event => setText(event.target.value)} />
        <Dropdown label={t.home.sourceFilter} value={source} onChange={value => { setSource(value); setPage(0) }}
          options={[{ value: '', label: t.feed.all }, ...sourceNames.map(name => ({ value: name, label: name }))]} />
        <Dropdown label={t.home.sort} value={sort} onChange={value => { setSort(value); setPage(0) }}
          options={[{ value: 'varied', label: t.home.varied }, { value: 'latest', label: t.home.latest },
            { value: 'tracked', label: t.home.mostTracked }]} />
      </div></div>
      {gate.error && <p className="notice" role="alert">{t.wallet.unknown}</p>}
      {!!feed.data?.unavailable.length && <p className="notice" role="status">{t.feed.partial}</p>}
      {feed.isError && !items.length ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} />
        : !feed.isPending && !items.length ? <EmptyState title={t.feed.empty} detail={t.feed.emptyText} />
          : <>
            {feed.isPending && <span className="sr-only" role="status">{t.common.loading}</span>}
            {!!leadCount && <div className="news-leads">{items.slice(0, leadCount).map(storyCard)}
              {feed.isPending && Array.from({ length: leadCount }, (_, index) => <NewsSkeleton key={index} />)}</div>}
            <div className={'news-grid' + (leadCount ? ' news-below-leads' : '')}>{items.slice(leadCount).map(storyCard)}
              {feed.isPending && Array.from({ length: 8 - leadCount }, (_, index) => <NewsSkeleton key={index} />)}</div>
          </>}
      {(page > 0 || hasNextPage) && <Pagination label={t.nav.feed} page={page} canAdvance={hasNextPage} pending={feed.isPending} onChange={changePage} />}
    </section>
    {gate.gate}
  </motion.div>
}
