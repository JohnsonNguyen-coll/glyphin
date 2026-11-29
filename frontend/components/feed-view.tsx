'use client'

import { motion } from 'framer-motion'
import { useState } from 'react'
import { useFeed } from '@/lib/data/hooks'
import type { Story } from '@/lib/data/types'
import { locale, t } from '@/lib/i18n'
import { Card, Chip, DataTable, EmptyState, ErrorState, LoadingState, StatusDot, type Column } from '@/components/ui/primitives'
import { MetricStat } from '@/components/ui/feedback'

const formatDate = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const storyColumns: Column<Story>[] = [
  { key: 'topic', label: t.feed.topic, render: story => <a className="story-link" href={story.url} target="_blank" rel="noreferrer">{story.title}</a>,
    compare: (a, b) => a.title.localeCompare(b.title, locale) },
  { key: 'source', label: t.feed.source, render: story => <span className="table-source">{story.source}</span>, compare: (a, b) => a.source.localeCompare(b.source, locale) },
  { key: 'date', label: t.feed.published, render: story => <time dateTime={story.publishedAt}>{formatDate.format(new Date(story.publishedAt))}</time>,
    compare: (a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) },
]

export function FeedView() {
  const query = useFeed()
  const [source, setSource] = useState('')
  const [filter, setFilter] = useState('')
  const all = query.data?.stories ?? []
  const sources = [...new Set(all.map(story => story.source))]
  const rows = all.filter(story => (!source || source === story.source) && story.title.toLocaleLowerCase(locale).includes(filter.trim().toLocaleLowerCase(locale)))

  return <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25 }}>
    <section className="feed-hero">
      <div className="feed-hero-copy"><p className="eyebrow">{t.feed.label}</p><h1>{t.feed.title}</h1><p>{t.feed.subtitle}</p></div>
      {query.data && <div className="hero-stats"><MetricStat label={t.feed.discussions} value={all.length} />
        <MetricStat label={t.feed.sources} value={sources.filter(item => !query.data.unavailable.includes(item)).length} /></div>}
    </section>
    <section className="feed-section" aria-labelledby="latest">
      <div className="section-heading"><h2 id="latest">{t.feed.latest}</h2>{query.data && !query.data.unavailable.length && <StatusDot label={t.feed.live} tone="positive" />}</div>
      {query.isPending ? <Card><LoadingState /></Card>
        : query.isError ? <Card><ErrorState detail={t.feed.failed} onRetry={() => void query.refetch()} /></Card>
        : <Card className="feed-card"><div className="filter-bar">
          <div className="chips" role="group" aria-label={t.feed.source}>
            <Chip pressed={source === ''} onClick={() => setSource('')}>{t.feed.all}</Chip>
            {sources.map(item => <Chip key={item} pressed={source === item} onClick={() => setSource(item)}>{item}</Chip>)}
          </div>
          <input type="search" className="text-input" aria-label={t.feed.search} placeholder={t.feed.search} value={filter} onChange={event => setFilter(event.target.value)} />
        </div>
        {!!query.data.unavailable.length && <p className="notice" role="status">{t.feed.partial}</p>}
        {rows.length ? <DataTable label={t.feed.latest} rows={rows} columns={storyColumns} rowKey={story => story.url} />
          : <EmptyState title={t.feed.empty} detail={t.feed.emptyText} />}</Card>}
    </section>
  </motion.div>
}
