'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { ResearchHistory } from './research-history'
import { ResearchDataTools } from './research-data-tools'
import { StoryAssign } from '@/components/story-assign'
import { useNewsDiscovery } from '@/lib/data/feed-hooks'
import type { NewsItem } from '../../../backend/research/news'
import { Tabs } from '@/components/ui/overlays'
import { Button, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { locale, t } from '@/locales'

const published = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

export function ResearchHome() {
  const formId = useId()
  const [question, setQuestion] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [setup, setSetup] = useState<{ source: NewsItem; question: string }>()
  const discovery = useNewsDiscovery(submitted)

  return <div className="research-home">
    <header className="page-heading section-heading"><h1>{t.nav.research}</h1></header>
    <Tabs label={t.nav.research} items={[
      { id: 'new', label: copy.newResearch, keepMounted: true, content: <div className="research-start">
        {setup ? <>
          <div className="research-start-review"><div><p>{copy.selectedSource}</p>
            <a href={setup.source.url} target="_blank" rel="noreferrer">{setup.source.title}</a></div>
            <Button variant="secondary" onClick={() => setSetup(undefined)}>{copy.changeSource}</Button></div>
          <StoryAssign key={setup.source.id} story={setup.source} focusAssignment initialPrompt={setup.question} layout="inline" />
        </> : <><Card className="research-start-card">
          <h2>{copy.startTitle}</h2>
          <p>{copy.startDescription}</p>
          <form onSubmit={event => {
            event.preventDefault()
            const next = question.trim()
            if (!next) return
            if (next === submitted) void discovery.refetch()
            else setSubmitted(next)
          }}>
            <div className="research-start-composer">
              <label className="sr-only" htmlFor={formId + '-question'}>{copy.question}</label>
              <textarea id={formId + '-question'} rows={3} className="text-input" placeholder={copy.startPlaceholder}
                maxLength={1200} required value={question} onChange={event => setQuestion(event.target.value)} />
              <div className="research-start-controls">
                <Button type="submit" disabled={!question.trim() || discovery.isFetching && submitted === question.trim()}>
                  {discovery.isFetching && submitted === question.trim() ? copy.searchingNews : copy.findNews}
                </Button>
              </div>
            </div>
            <div className="research-start-note">
              <p>{copy.discoveryNote}</p>
              <Link href="/feed">{t.nav.feed}</Link>
            </div>
          </form>
        </Card>
          {submitted && <section className="research-discovery" aria-labelledby={formId + '-results'} aria-busy={discovery.isFetching}>
            <div className="research-discovery-heading"><h2 id={formId + '-results'}>{copy.results}</h2>
              {discovery.data?.window && <span>{copy.windows[discovery.data.window]}</span>}</div>
            <p className="research-discovery-query">{submitted}</p>
            {discovery.isFetching ? <LoadingState /> : discovery.isError
              ? <ErrorState detail={copy.sourceError} onRetry={() => void discovery.refetch()} />
              : discovery.data && <>
                {!!discovery.data.unavailable.length && <p role="status" className="research-discovery-query">{t.feed.partial}</p>}
                {discovery.data.stories.length ? <ul className="research-discovery-list">
                  {discovery.data.stories.map(source => <li key={source.id}>
                    <article>
                      <div className="research-discovery-meta">
                        <span>{source.source}</span>
                        <time dateTime={source.publishedAt}>{published.format(new Date(source.publishedAt))}</time>
                      </div>
                      <h3>{source.title}</h3>
                      {source.summary && <p>{source.summary}</p>}
                      <div className="research-discovery-actions">
                        <a href={source.url} target="_blank" rel="noreferrer">{t.story.original}</a>
                        <Button variant="secondary" onClick={() => setSetup({ source, question: submitted })}>{copy.researchArticle}</Button>
                      </div>
                    </article>
                  </li>)}
                </ul> : <EmptyState title={copy.noResults} detail={copy.noResultsDetail} />}
              </>}
          </section>}
        </>}
      </div> },
      { id: 'history', label: copy.history, content: <Card className="feature-card research-home-history"><ResearchHistory /></Card> },
      { id: 'data', label: copy.tools, content: <ResearchDataTools /> },
    ]} />
  </div>
}
