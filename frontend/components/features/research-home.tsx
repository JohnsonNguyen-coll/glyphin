'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { useConnection } from 'wagmi'
import { ResearchHistory } from './research-history'
import { ResearchDataTools } from './research-data-tools'
import { StoryAssign } from '@/components/story-assign'
import { useNewsDiscovery } from '@/lib/data/feed-hooks'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useResearchChat } from '@/lib/data/chat'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import type { NewsItem } from '../../../backend/research/news'
import { Tabs } from '@/components/ui/overlays'
import { Button, Card, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { useWalletDialog } from '@/components/wallet-dialog'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { locale, t } from '@/locales'

const published = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

type ResearchArticle = Pick<NewsItem, 'id' | 'title' | 'url'>
type GuestDraft = { question: string; topic: string; story?: ResearchArticle }

export function ResearchHome() {
  const { address } = useConnection()
  const [guestDraft, setGuestDraft] = useState<GuestDraft>()
  return <ResearchDesk key={address?.toLowerCase() ?? 'guest'} address={address}
    guestDraft={address ? guestDraft : undefined} setGuestDraft={setGuestDraft} />
}

function ResearchDesk({ address, guestDraft, setGuestDraft }: {
  address?: string; guestDraft?: GuestDraft; setGuestDraft: (draft?: GuestDraft) => void
}) {
  const formId = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  const connect = useWalletDialog()
  const identity = useAgentIdentity()
  const canAsk = !!address && identity.data?.status === 'held' && !identity.isError
  const chat = useResearchChat('glyphin.chat.desk:' + (address?.toLowerCase() ?? 'guest'), true)
  const question = guestDraft?.question || chat.draft
  const [submitted, setSubmitted] = useState(guestDraft?.topic ?? '')
  const [focusedStory, setFocusedStory] = useState(guestDraft?.story)
  const [freshTopic, setFreshTopic] = useState(false)
  const [setup, setSetup] = useState<{ source: ResearchArticle; question: string }>()
  const discovery = useNewsDiscovery(submitted)
  const previous = [...chat.messages].reverse().find(message => message.role === 'user')?.context
  const activeContext = focusedStory ? { source: focusedStory.id }
    : submitted ? { topic: submitted } : freshTopic ? undefined : previous
  const hasActivity = !!(chat.messages.length || submitted)

  useEffect(() => {
    if (atEnd.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [chat.messages, chat.streaming, setup])

  useEffect(() => {
    if (!address && chat.ready) setGuestDraft({ question: chat.draft, topic: submitted, story: focusedStory })
  }, [address, chat.draft, chat.ready, submitted, focusedStory, setGuestDraft])

  function writeDraft(text: string) {
    if (address) setGuestDraft(undefined)
    chat.setDraft(text)
  }

  function connectForChat() {
    setGuestDraft({ question, topic: submitted, story: focusedStory })
    connect()
  }

  function findCoverage() {
    const next = question.trim()
    if (!next || discovery.isFetching && submitted === next) return
    atEnd.current = false
    if (transcript.current) transcript.current.scrollTop = 0
    setFocusedStory(undefined)
    setFreshTopic(false)
    if (next === submitted) void discovery.refetch()
    else setSubmitted(next)
  }

  function ask() {
    if (!question.trim() || chat.busy) return
    if (!canAsk) return
    if (chat.send(question, activeContext)) {
      atEnd.current = true
      setGuestDraft(undefined)
      if (!activeContext) setSubmitted(question.trim())
      setFreshTopic(false)
      field.current?.focus()
    }
  }

  function askAbout(source: ResearchArticle) {
    setFocusedStory(source)
    writeDraft(question.trim() || copy.articlePrompt)
    field.current?.focus()
  }

  const coverage = submitted && <section className="research-discovery" aria-labelledby={formId + '-results'} aria-busy={discovery.isFetching}>
    <div className="research-discovery-heading"><h3 id={formId + '-results'}>{copy.results}</h3>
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
              <h4>{source.title}</h4>
              {source.summary && <p>{source.summary}</p>}
              <div className="research-discovery-actions">
                <a href={source.url} target="_blank" rel="noreferrer">{t.story.original}</a>
                <Button variant="ghost" onClick={() => askAbout(source)}>{copy.askAboutArticle}</Button>
                <Button variant="secondary" onClick={() => setSetup({ source, question: submitted })}>{copy.trackArticle}</Button>
              </div>
            </article>
          </li>)}
        </ul> : <EmptyState title={copy.noResults} detail={copy.noResultsDetail} />}
      </>}
  </section>

  return <div className="research-home">
    <header className="page-heading section-heading"><h1>{t.nav.research}</h1></header>
    <Tabs label={t.nav.research} items={[
      { id: 'new', label: copy.deskTab, keepMounted: true, content: <div className="research-start">
        {setup && <>
          <div className="research-start-review"><div><p>{copy.selectedSource}</p>
            <a href={setup.source.url} target="_blank" rel="noreferrer">{setup.source.title}</a></div>
            <Button variant="secondary" onClick={() => setSetup(undefined)}>{copy.backToChat}</Button></div>
          <StoryAssign key={setup.source.id} story={setup.source} focusAssignment initialPrompt={setup.question} layout="inline" />
        </>}
        <div hidden={!!setup}><Card className="research-start-card" data-active={hasActivity}>
          <div className="desk-header">
            <span className="desk-symbol" aria-hidden="true"><MessageSquare size={21} /></span>
            <h2>{hasActivity ? copy.assistant : copy.startTitle}</h2>
            {!hasActivity && <p>{copy.startDescription}</p>}
          </div>
          {hasActivity && <div className="desk-conversation" ref={transcript} role="region" aria-label={copy.conversation} tabIndex={0}
            onScroll={event => {
              const node = event.currentTarget
              atEnd.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48
            }}>
            {coverage}
            {chat.messages.map((message, index) => <article className="chat-message" data-role={message.role} key={message.id}>
              <header><strong>{message.role === 'user' ? copy.you : copy.assistant}</strong></header>
              <p>{message.text}</p>
              {!!message.citations?.length && <div className="desk-citations">
                <h3>{copy.answerSources}</h3>
                <ol>{message.citations.map(citation => {
                  const date = Date.parse(citation.publishedAt ?? '')
                  const source = citation.id && citation.title ? { id: citation.id, title: citation.title, url: citation.url } : undefined
                  if (!/^https?:\/\//i.test(citation.url)) return null
                  return <li key={citation.url}>
                    <a href={citation.url} target="_blank" rel="noreferrer">{citation.title ?? citation.source}</a>
                    <div className="research-discovery-meta"><span>{citation.source}</span>
                      {Number.isFinite(date) && <time dateTime={citation.publishedAt}>{published.format(date)}</time>}</div>
                    {source && <div className="desk-citation-actions">
                      <Button variant="ghost" onClick={() => askAbout(source)}>{copy.askAboutArticle}</Button>
                      <Button variant="secondary" onClick={() => setSetup({
                        source, question: chat.messages[index - 1]?.role === 'user' ? chat.messages[index - 1].text : source.title,
                      })}>{copy.trackArticle}</Button>
                    </div>}
                  </li>
                })}</ol>
              </div>}
              {message.role === 'user' && (chat.failed === message.id || !chat.busy && message.awaiting) &&
                <div className="chat-message-actions">
                  <span>{chat.failed === message.id && chat.failureReason ? copy.replyErrors[chat.failureReason] : copy.interrupted}</span>
                  <Button variant="ghost" disabled={!canAsk || chat.busy} onClick={() => chat.retry(message.id)}>{copy.retry}</Button>
                </div>}
            </article>)}
            {chat.streaming && <article className="chat-message" data-role="assistant">
              <header><strong>{copy.assistant}</strong></header><p>{chat.streaming.text}</p>
            </article>}
            {chat.busy && <p role="status" className="chat-response-state">{copy.responding}</p>}
          </div>}
          <form className="desk-composer" onSubmit={event => {
            event.preventDefault()
            if (canAsk) ask()
            else findCoverage()
          }}>
            {activeContext && <div className="desk-context">
              <span>{focusedStory?.title ?? ('topic' in activeContext ? activeContext.topic : copy.previousSource)}</span>
              <Button variant="ghost" onClick={() => {
                setFocusedStory(undefined); setSubmitted(''); setFreshTopic(true); field.current?.focus()
              }}>{copy.clearContext}</Button>
            </div>}
            <div className="research-start-composer">
              <label className="sr-only" htmlFor={formId + '-question'}>{copy.question}</label>
              <textarea id={formId + '-question'} ref={field} rows={3} className="text-input" placeholder={copy.startPlaceholder}
                maxLength={1200} required value={question} onChange={event => writeDraft(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    if (canAsk) ask()
                    else findCoverage()
                  }
                }} />
              <div className="research-start-controls">
                <Button variant={canAsk ? 'secondary' : 'primary'} onClick={findCoverage}
                  disabled={!question.trim() || discovery.isFetching && submitted === question.trim()}>
                  {discovery.isFetching && submitted === question.trim() ? copy.searchingNews : copy.findNews}
                </Button>
                {chat.busy ? <Button variant="secondary" onClick={chat.stop}>{copy.stop}</Button>
                  : canAsk ? <Button type="submit" disabled={!chat.ready || !question.trim()}>{copy.askAgent}</Button>
                  : !address ? <Button variant="secondary" onClick={connectForChat}>{copy.connectToChat}</Button>
                  : identity.isError ? <Button variant="secondary" onClick={() => void identity.refetch()}>{t.common.retry}</Button>
                  : identity.isPending ? <Button disabled>{t.wallet.checking}</Button>
                  : <a className={buttonStyles({ variant: 'secondary' })} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>}
              </div>
            </div>
            <div className="research-start-note">
              <p>{canAsk ? copy.chatAuthorization : identity.isError ? t.wallet.unknown : copy.deskGuest}</p>
              <Link href="/feed">{t.nav.feed}</Link>
            </div>
            {chat.storageError && <p role="alert">{copy.storage}</p>}
          </form>
        </Card></div>
      </div> },
      { id: 'history', label: copy.history, content: <Card className="feature-card research-home-history"><ResearchHistory /></Card> },
      { id: 'data', label: copy.tools, content: <ResearchDataTools /> },
    ]} />
  </div>
}
