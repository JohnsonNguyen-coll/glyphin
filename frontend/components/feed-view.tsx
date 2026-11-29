'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import type { NewsItem } from '../../backend/research/news'
import type { Story } from '@/lib/data/types'
import { useMetrics, useNewsFeed } from '@/lib/data/feed-hooks'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { locale, t } from '@/locales'
import { Badge, Button, buttonStyles, Card, Chip, EmptyState, ErrorState, Skeleton, type Column } from '@/components/ui/primitives'
import { MetricStat } from '@/components/ui/feedback'
import { useStoryTrack } from '@/components/story-track'
import { Onboarding } from '@/components/features/onboarding'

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
  return <article className="news-card">
    <div className="news-meta">
      <div className="news-source">
        <span className="source-icon" aria-hidden="true">{failedIcon ? story.source.charAt(0)
          : <img src={story.favicon} alt="" width="20" height="20" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedIcon(true)} />}</span>
        <span>{story.source}</span>
      </div>
      <time dateTime={story.publishedAt} title={formatDate.format(new Date(story.publishedAt))}>{relativeDate(story.publishedAt)}</time>
    </div>
    <div className="news-tags"><Badge>{t.home.categories[story.category]}</Badge><span>{t.home.types[story.type]}</span></div>
    <h3><a className="story-link" href={story.url} target="_blank" rel="noreferrer">{story.title}</a></h3>
    {story.summary && <p className="news-summary"><a href={story.url} target="_blank" rel="noreferrer">{story.summary}</a></p>}
    <div className="news-caption">{story.summary ? story.summarizedByAI ? t.home.summarized : t.home.excerpt : t.home.summaryMissing}</div>
    <div className="news-actions"><a className={buttonStyles({ variant: 'secondary' })} href={story.url} target="_blank" rel="noreferrer">{t.home.read}</a>
      <Button onClick={onTrack} disabled={checking}>{t.tracking.track}</Button></div>
    <div className="news-foot">{story.tracking === null ? t.home.trackingUnavailable
      : t.home.trackingCount.replace('{count}', numbers.format(story.tracking))}</div>
  </article>
}

function NewsSkeleton() {
  return <Card className="news-skeleton"><Skeleton className="h-5 w-2/5" /><Skeleton className="h-8 w-full" /><Skeleton className="h-5 w-4/5" /><Skeleton className="h-9 w-1/2" /></Card>
}

function MetricStrip() {
  const metrics = useMetrics()
  const keys = Object.keys(t.home.metrics) as (keyof typeof t.home.metrics)[]
  return <section className="home-metrics" aria-label={t.home.metricsLabel}>
    {keys.map(key => <Card key={key}>{metrics.isPending
      ? <div role="status"><span className="sr-only">{t.home.metrics[key]} {t.common.loading}</span><Skeleton className="h-12 w-24" /></div>
      : <MetricStat label={t.home.metrics[key]} value={metrics.data?.[key] ?? undefined} />}</Card>)}
  </section>
}

export function FeedView() {
  const [category, setCategory] = useState('all')
  const [text, setText] = useState('')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('latest')
  const gate = useStoryTrack()
  const feed = useNewsFeed({ category, text: filter, sort })
  const target = useRef<HTMLDivElement>(null)
  const items = useMemo(() => Array.from(new Map(feed.data?.pages.flatMap(page => page.stories.map(story => [story.id, story] as const))).values()), [feed.data])
  const { fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = feed

  useEffect(() => {
    const timer = window.setTimeout(() => setFilter(text), 250)
    return () => window.clearTimeout(timer)
  }, [text])

  useEffect(() => {
    if (!target.current || !hasNextPage || isFetchingNextPage || isFetchNextPageError) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) void fetchNextPage({ cancelRefetch: false })
    }, { rootMargin: '0px 0px 180px' })
    observer.observe(target.current)
    return () => observer.disconnect()
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError])

  return <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24 }}>
    <section className="home-hero">
      <h1>{t.home.headline}</h1><p>{t.home.subtitle}</p>
      <div className="hero-actions"><a className={buttonStyles()} href="#feed-results">{t.home.explore}</a>
        <a className={buttonStyles({ variant: 'secondary' })} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a></div>
    </section>
    <MetricStrip />
    <Onboarding />
    <section className="home-feed" id="feed-results" aria-labelledby="feed-title">
      <h2 id="feed-title">{t.nav.feed}</h2>
      <div className="sticky-filters"><div className="chips" role="group" aria-label={t.home.filterLabel}>
        {Object.entries(t.home.categories).map(([key, label]) => <Chip key={key} pressed={category === key} onClick={() => setCategory(key)}>{label}</Chip>)}
      </div><div className="filter-fields">
        <input type="search" className="text-input" aria-label={t.feed.search} placeholder={t.feed.search} value={text} maxLength={200} onChange={event => setText(event.target.value)} />
        <select className="text-input" aria-label={t.home.sort} value={sort} onChange={event => setSort(event.target.value)}>
          <option value="latest">{t.home.latest}</option><option value="tracked">{t.home.mostTracked}</option>
        </select>
      </div></div>
      {gate.error && <p className="notice" role="alert">{t.wallet.unknown}</p>}
      {feed.data?.pages.some(page => page.unavailable.length > 0) && <p className="notice" role="status">{t.feed.partial}</p>}
      {feed.isError && !items.length ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} />
        : !feed.isPending && !items.length ? <EmptyState title={t.feed.empty} detail={t.feed.emptyText} />
          : <div className="news-grid">{items.map(story => <NewsCard key={story.id} story={story}
            checking={gate.checking} onTrack={() => void gate.track(story.id)} />)}
            {(feed.isPending || isFetchingNextPage) && <><span className="sr-only" role="status">{t.common.loading}</span>
              {Array.from({ length: feed.isPending ? 6 : 3 }, (_, index) => <NewsSkeleton key={index} />)}</>}</div>}
      {isFetchNextPageError ? <ErrorState detail={t.feed.failed} onRetry={() => void fetchNextPage()} />
        : hasNextPage && <div ref={target} className="news-sentinel">
          <Button variant="secondary" disabled={isFetchingNextPage} onClick={() => void fetchNextPage({ cancelRefetch: false })}>{t.home.more}</Button>
        </div>}
    </section>
    {gate.gate}
  </motion.div>
}
