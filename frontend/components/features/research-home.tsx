'use client'

import Link from 'next/link'
import { useId, useState } from 'react'
import { ResearchHistory } from './research-history'
import { ResearchDataTools } from './research-data-tools'
import { StoryAssign } from '@/components/story-assign'
import { useNewsPage } from '@/lib/data/feed-hooks'
import type { NewsItem } from '../../../backend/research/news'
import { Tabs } from '@/components/ui/overlays'
import { Dropdown } from '@/components/ui/dropdown'
import { Button, Card } from '@/components/ui/primitives'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { t } from '@/locales'

export function ResearchHome() {
  const formId = useId()
  const [question, setQuestion] = useState('')
  const [sourceId, setSourceId] = useState('')
  const [setup, setSetup] = useState<{ source: NewsItem; question: string }>()
  const feed = useNewsPage({ category: 'all', text: '', sort: 'latest' }, 0)
  const sources = feed.data?.stories ?? []
  const selectedSource = sources.find(source => source.id === sourceId)

  return <div className="research-home">
    <header className="page-heading section-heading"><h1>{t.nav.research}</h1></header>
    <Tabs label={t.nav.research} items={[
      { id: 'new', label: copy.newResearch, keepMounted: true, content: <div className="research-start">
        {setup ? <>
          <div className="research-start-review"><div><p>{copy.selectedSource}</p>
            <a href={setup.source.url} target="_blank" rel="noreferrer">{setup.source.title}</a></div>
            <Button variant="secondary" onClick={() => setSetup(undefined)}>{copy.changeSource}</Button></div>
          <StoryAssign key={setup.source.id} story={setup.source} focusAssignment initialPrompt={setup.question} layout="inline" />
        </> : <Card className="research-start-card">
          <h2>{copy.startTitle}</h2>
          <p>{copy.startDescription}</p>
          <form onSubmit={event => {
            event.preventDefault()
            if (question.trim() && selectedSource) setSetup({ source: selectedSource, question: question.trim() })
          }}>
            <div className="research-start-composer">
              <label className="sr-only" htmlFor={formId + '-question'}>{copy.question}</label>
              <textarea id={formId + '-question'} rows={3} className="text-input" placeholder={copy.startPlaceholder}
                maxLength={1200} required value={question} onChange={event => setQuestion(event.target.value)} />
              <div className="research-start-controls">
                <div className="research-start-source">
                  <label htmlFor={formId + '-source'}>{copy.selectedSource}</label>
                  <Dropdown id={formId + '-source'} required value={sourceId} disabled={!sources.length}
                    placeholder={feed.isPending ? copy.loadingSources : sources.length ? copy.chooseSource : copy.noSources}
                    options={sources.map(source => ({ value: source.id, label: source.title, detail: source.source }))}
                    onChange={setSourceId} />
                </div>
                <Button type="submit" disabled={!question.trim() || !selectedSource}>{copy.reviewTask}</Button>
              </div>
            </div>
            <div className="research-start-note">
              {feed.isError ? <p role="status">{copy.sourceError} <Button variant="ghost" onClick={() => void feed.refetch()}>{t.common.retry}</Button></p>
                : <p>{copy.afterReview}</p>}
              <Link href="/feed">{t.nav.feed}</Link>
            </div>
          </form>
        </Card>}
      </div> },
      { id: 'history', label: copy.history, content: <Card className="feature-card research-home-history"><ResearchHistory /></Card> },
      { id: 'data', label: copy.tools, content: <ResearchDataTools /> },
    ]} />
  </div>
}
