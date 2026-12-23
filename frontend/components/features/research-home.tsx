'use client'

import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { arcTestnet } from 'viem/chains'
import { useConnection, useSwitchChain } from 'wagmi'
import { ResearchHistory } from './research-history'
import { ResearchDataTools } from './research-data-tools'
import { StoryAssign } from '@/components/story-assign'
import { useNewsDiscovery } from '@/lib/data/feed-hooks'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useResearchChat } from '@/lib/data/chat'
import { RESEARCH_IDENTITY_PATH } from '@/lib/data/network'
import type { NewsItem } from '../../../backend/research/news'
import { Drawer, Tabs } from '@/components/ui/overlays'
import { Button, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'
import { ResearchAgentLabel } from '@/components/ui/research-agent-label'
import { ResearchReplyPreview } from '@/components/ui/research-reply-preview'
import { useWalletDialog } from '@/components/wallet-dialog'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { locale, t } from '@/locales'

const published = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

type ResearchArticle = Pick<NewsItem, 'id' | 'title' | 'url'> & Partial<Pick<NewsItem, 'category'>>
type GuestDraft = { question: string; story?: ResearchArticle }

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
  const searchField = useRef<HTMLInputElement>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const assignment = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  const drawerReturn = useRef<'composer' | 'tracking' | undefined>(undefined)
  const connect = useWalletDialog()
  const identity = useAgentIdentity()
  const { chainId } = useConnection()
  const network = useSwitchChain()
  const wrongNetwork = !!address && chainId !== arcTestnet.id
  const canAsk = !!address && !wrongNetwork && identity.data?.status === 'held' && !identity.isError
  const chat = useResearchChat('glyphin.chat.desk:' + (address?.toLowerCase() ?? 'guest'), true)
  const question = guestDraft?.question || chat.draft
  const [submitted, setSubmitted] = useState('')
  const [searchText, setSearchText] = useState('')
  const [coverageOpen, setCoverageOpen] = useState(false)
  const [focusedStory, setFocusedStory] = useState(guestDraft?.story)
  const [freshTopic, setFreshTopic] = useState(false)
  const [setup, setSetup] = useState<{ source: ResearchArticle; question: string }>()
  const discovery = useNewsDiscovery(submitted)
  const previous = [...chat.messages].reverse().find(message => message.role === 'user')?.context
  const activeContext = focusedStory ? { source: focusedStory.id }
    : !freshTopic && previous && 'source' in previous ? previous : undefined
  const hasActivity = !!chat.messages.length

  useEffect(() => {
    if (atEnd.current && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight
  }, [chat.messages, chat.streaming, chat.busy, setup])

  useEffect(() => {
    if (!address && chat.ready) setGuestDraft({ question: chat.draft, story: focusedStory })
  }, [address, chat.draft, chat.ready, focusedStory, setGuestDraft])

  function writeDraft(text: string) {
    if (address) setGuestDraft(undefined)
    chat.setDraft(text)
  }

  function connectForChat() {
    setGuestDraft({ question, story: focusedStory })
    connect()
  }

  function findCoverage(text: string) {
    const next = text.trim()
    if (!next || discovery.isFetching && submitted === next) return
    if (next === submitted) void discovery.refetch()
    else setSubmitted(next)
  }

  function ask() {
    if (!question.trim() || chat.busy) return
    if (!address) { connectForChat(); return }
    if (!canAsk) return
    if (chat.send(question, activeContext)) {
      atEnd.current = true
      setGuestDraft(undefined)
      setFreshTopic(false)
      field.current?.focus()
    }
  }

  function askAbout(source: ResearchArticle, fromCoverage = false) {
    setFocusedStory(source)
    writeDraft(question.trim() || copy.articlePrompt)
    if (fromCoverage) {
      drawerReturn.current = 'composer'
      setCoverageOpen(false)
    } else field.current?.focus()
  }

  const coverage = submitted && <section className="research-discovery" aria-labelledby={formId + '-results'} aria-busy={discovery.isFetching}>
    <div className="research-discovery-heading"><h3 id={formId + '-results'}>{copy.results}</h3>
      {discovery.data?.window && <span>{copy.windows[discovery.data.window]}</span>}</div>
    {searchText.trim() !== submitted && <p className="research-discovery-query">{copy.previousSearch.replace('{query}', submitted)}</p>}
    {discovery.isFetching ? <LoadingState /> : discovery.isError
      ? <ErrorState detail={copy.sourceError} onRetry={() => void discovery.refetch()} />
      : discovery.data && <>
        {!!discovery.data.unavailable.length && <p role="status" className="research-discovery-notice">{t.feed.partial}</p>}
        {discovery.data.stories.length ? <ul className="research-discovery-list">
          {discovery.data.stories.map(source => <li key={source.id}>
            <article>
              <div className="research-discovery-meta">
                <span>{source.source}</span>
                {source.type === 'preprint' && <span>{t.home.types.preprint}</span>}
                <time dateTime={source.publishedAt}>{published.format(new Date(source.publishedAt))}</time>
              </div>
              <h4><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></h4>
              {source.summary && <p>{source.summary}</p>}
              <div className="research-discovery-actions">
                <Button variant="ghost" onClick={() => askAbout(source, true)}>{copy.askAboutArticle}</Button>
                <Button variant="secondary" onClick={() => {
                  drawerReturn.current = 'tracking'
                  setCoverageOpen(false)
                  setSetup({ source, question: submitted })
                }}>{copy.trackArticle}</Button>
              </div>
            </article>
          </li>)}
        </ul> : <div className="research-discovery-empty" role="status">
          <h4>{copy.noResults}</h4><p>{copy.noResultsDetail}</p>
        </div>}
      </>}
  </section>

  const articleSearch = <Drawer title={copy.coverageTitle} description={copy.coverageDescription} open={coverageOpen}
      trigger={<Button variant="ghost" className="desk-coverage-trigger">{copy.findNews}</Button>}
      onOpenChange={open => {
        setCoverageOpen(open)
        if (open && !searchText && question.trim()) {
          setSearchText(question)
          if (question.trim() !== submitted) findCoverage(question)
        }
      }}
      onOpenAutoFocus={event => {
        event.preventDefault()
        searchField.current?.focus()
      }}
      onCloseAutoFocus={event => {
        const target = drawerReturn.current
        if (!target) return
        event.preventDefault()
        drawerReturn.current = undefined
        if (target === 'composer') field.current?.focus()
        else assignment.current?.querySelector<HTMLElement>('#assign')?.focus()
      }}>
      <form className="desk-coverage-search" onSubmit={event => { event.preventDefault(); event.stopPropagation(); findCoverage(searchText) }}>
        <label htmlFor={formId + '-coverage'}>{copy.coverageQuery}</label>
        <input id={formId + '-coverage'} ref={searchField} className="text-input" type="search" maxLength={1200}
          placeholder={copy.coveragePlaceholder} value={searchText} onChange={event => setSearchText(event.target.value)} />
        <Button type="submit" disabled={!searchText.trim() || discovery.isFetching}>
          {discovery.isFetching ? copy.searchingNews : copy.coverageSearch}
        </Button>
      </form>
      {coverage}
    </Drawer>

  return <div className="research-home">
    <header className="page-heading section-heading"><h1>{t.nav.research}</h1></header>
    <div className="research-workspace">
      <Tabs label={t.nav.research} items={[
        { id: 'new', label: copy.deskTab, keepMounted: true, content: <div className="research-start">
          {setup && <div ref={assignment}>
            <div className="research-start-review"><div><p>{copy.selectedSource}</p>
              <a href={setup.source.url} target="_blank" rel="noreferrer">{setup.source.title}</a></div>
              <Button variant="secondary" onClick={() => {
                setSetup(undefined)
                requestAnimationFrame(() => field.current?.focus())
              }}>{copy.backToChat}</Button></div>
            <StoryAssign key={setup.source.id} story={setup.source} focusAssignment initialPrompt={setup.question} layout="inline" />
          </div>}
          <div hidden={!!setup}><div className="research-start-card" data-active={hasActivity}>
            {!hasActivity && <div className="desk-intro">
              <h2>{copy.startTitle}</h2>
              <p>{copy.startDescription}</p>
            </div>}
            {hasActivity && <div className="desk-conversation" ref={transcript} role="region" aria-label={copy.conversation} tabIndex={0}
              onScroll={event => {
                const node = event.currentTarget
                atEnd.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48
              }}>
              {chat.messages.map((message, index) => <article className="chat-message" data-role={message.role} key={message.id}>
                <header>{message.role === 'user'
                  ? <strong>{copy.you}</strong>
                  : <ResearchAgentLabel>{copy.assistant}</ResearchAgentLabel>}</header>
                <p>{message.text}</p>
                {!!message.citations?.length && <div className="desk-citations">
                  <h3>{copy.answerSources}</h3>
                  <ol>{message.citations.map(citation => {
                    const date = Date.parse(citation.publishedAt ?? '')
                    const source = citation.id && citation.title ? { id: citation.id, title: citation.title, url: citation.url } : undefined
                    if (!/^https?:\/\//i.test(citation.url)) return null
                    return <li key={citation.url} value={citation.number}>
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
              {chat.busy && <ResearchReplyPreview text={chat.streaming?.text} />}
            </div>}
            <form className="desk-composer" onSubmit={event => { event.preventDefault(); ask() }}>
              {activeContext && <div className="desk-context">
                <span><strong>{copy.selectedSource}</strong> {focusedStory?.title ?? copy.previousSource}</span>
                <Button variant="ghost" onClick={() => {
                  setFocusedStory(undefined); setFreshTopic(true); field.current?.focus()
                }}>{copy.clearContext}</Button>
              </div>}
              <label className="desk-question-label" htmlFor={formId + '-question'}>{copy.question}</label>
              <div className="research-start-composer">
                <textarea id={formId + '-question'} ref={field} rows={3} className="text-input"
                  aria-describedby={formId + '-chat-note'} placeholder={copy.startPlaceholder}
                  maxLength={1200} required value={question} onChange={event => writeDraft(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      ask()
                    }
                  }} />
                <div className="research-start-controls">
                  {articleSearch}
                  {chat.busy ? <Button variant="secondary" onClick={chat.stop}>{copy.stop}</Button>
                    : canAsk ? <Button type="submit" disabled={!chat.ready || !question.trim()}>{copy.askAgent}</Button>
                    : !address ? <Button onClick={connectForChat}>{copy.connectToChat}</Button>
                    : wrongNetwork ? <Button disabled={network.isPending} onClick={() => network.mutate({ chainId: arcTestnet.id })}>{t.story.switchNetwork}</Button>
                    : identity.isError ? <Button variant="secondary" onClick={() => void identity.refetch()}>{t.common.retry}</Button>
                    : identity.isPending ? <Button disabled>{t.wallet.checking}</Button>
                    : <a className={buttonStyles({ variant: 'secondary' })} href={RESEARCH_IDENTITY_PATH}>{t.wallet.getId}</a>}
                </div>
              </div>
              <div className="research-start-note">
                <p id={formId + '-chat-note'}>{canAsk ? copy.chatAuthorization : network.isError && wrongNetwork ? t.story.networkFailed : wrongNetwork ? t.wallet.wrongChain : identity.isError ? t.wallet.unknown : copy.deskGuest}</p>
                {canAsk && <small>{copy.keyboard}</small>}
              </div>
              {chat.storageError && <p role="alert">{copy.storage}</p>}
            </form>
            {!hasActivity && !activeContext && <section className="desk-starters" aria-labelledby={formId + '-examples'}>
              <h3 id={formId + '-examples'}>{copy.starterLabel}</h3>
              <ul>{copy.starters.map(({ topic, prompt, detail }) => <li key={topic}>
                <button type="button" onClick={() => {
                  writeDraft(prompt)
                  field.current?.focus()
                }}>
                  <span className="desk-starter-topic">{topic}</span>
                  <strong>{prompt}</strong>
                  <span className="desk-starter-detail">{detail}</span>
                </button>
              </li>)}</ul>
              <Link href="/docs/quickstart">{copy.researchGuide}</Link>
            </section>}
          </div></div>
        </div> },
        { id: 'history', label: copy.history, content: <div className="research-workspace-page"><ResearchHistory /></div> },
        { id: 'data', label: copy.tools, content: <div className="research-workspace-page"><ResearchDataTools /></div> },
      ]} />
    </div>
  </div>
}
