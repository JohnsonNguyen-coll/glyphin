'use client'

import Link from 'next/link'
import { useStory } from '@/lib/data/feed-hooks'
import { locale, t } from '@/locales'
import { Badge, buttonStyles, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { StoryAssign } from './story-assign'

const timestamp = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

export function StoryView({ id, focusAssignment, initialPrompt }: { id: string; focusAssignment: boolean; initialPrompt?: string }) {
  const story = useStory(id)
  if (story.isPending) return <Card><LoadingState /></Card>
  if (story.isError) return <Card><ErrorState detail={t.feed.failed} onRetry={() => void story.refetch()} /></Card>
  if (!story.data) return <EmptyState title={t.tracking.storyMissing} detail={t.story.missing}
    action={<Link href="/app/feed" className={buttonStyles()}>{t.common.back}</Link>} />
  const source = story.data
  const preprint = source.type === 'preprint'
  const technology = source.category === 'technology' || source.category === 'quantum'

  return <div className="story-layout">
    <article className="story-reading">
      <Link className="button button-ghost story-back" href="/app/feed">{t.common.back}</Link>
      <header>
        <div className="news-tags"><Badge>{source.source}</Badge>{technology && <Badge>{t.home.types[source.type]}</Badge>}<time dateTime={source.publishedAt}>
          {timestamp.format(new Date(source.publishedAt))} UTC</time></div>
        <h1>{source.title}</h1>
        <a className={buttonStyles({ variant: 'secondary' })} href={source.url} target="_blank" rel="noreferrer">{preprint ? t.home.readPaper : t.story.original}</a>
      </header>
      <section className="reading-section" aria-labelledby="story-summary">
        <h2 id="story-summary">{preprint ? t.story.abstract : source.summaryKind === 'ai' ? t.story.aiSummary : t.story.excerpts}</h2>
        {source.bullets.length ? preprint ? <p>{source.bullets[0]}</p>
          : <ul className="story-bullets">{source.bullets.map((bullet, index) => <li key={index}>{bullet}</li>)}</ul>
          : <p>{t.home.summaryMissing}</p>}
      </section>
      {(!technology || !!source.entities.length) && <section className="reading-section" aria-labelledby="story-entities">
        <h2 id="story-entities">{t.story.entities}</h2>
        {source.entities.length ? <ul className="entity-chips">{source.entities.map(entity => <li key={entity.kind + entity.name}>
          <Badge><span>{t.story.entityKinds[entity.kind]}</span><strong>{entity.name}</strong></Badge>
        </li>)}</ul> : <p>{t.story.noEntities}</p>}
      </section>}
      {(!technology || !!source.related.length) && <section className="reading-section" aria-labelledby="story-related">
        <h2 id="story-related">{t.story.related}</h2>
        {source.related.length ? <ul className="related-sources">{source.related.map(reference => <li key={reference.url}>
          <Badge>{t.story.relatedType[reference.type]}</Badge><a href={reference.url} target="_blank" rel="noreferrer">{reference.label}</a>
        </li>)}</ul> : <p>{t.story.noSources}</p>}
      </section>}
    </article>
    <StoryAssign key={source.id} story={source} focusAssignment={focusAssignment} initialPrompt={initialPrompt} />
  </div>
}
