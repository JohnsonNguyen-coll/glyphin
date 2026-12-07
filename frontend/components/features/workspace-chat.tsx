'use client'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { useConnection } from 'wagmi'
import { bsc } from 'viem/chains'
import { useResearchChat } from '@/lib/data/chat'
import { chatStorageKey, takeTaskResearch } from '@/lib/data/research-chat-store'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useWorkspaceVersions } from '@/lib/data/workspace-hooks'
import { workspacePath, type TaskBrief } from '@/lib/data/research-task'
import { useToast } from '@/components/ui/feedback'
import { Drawer, Tabs } from '@/components/ui/overlays'
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, buttonStyles, type Tone } from '@/components/ui/primitives'
import { AnchorBadge, CitationChip, Timeline } from '@/components/ui/research-primitives'
import { ResearchAgentLabel } from '@/components/ui/research-agent-label'
import { StoryVoice } from '@/components/story-voice'
import { locale, t } from '@/locales'
import { evidence } from '@/locales/evidence'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { Gate } from './gate'
import { EvidenceCard } from './evidence-card'
import { SourceEvidencePanel } from './source-evidence-panel'
import { ResearchHistory } from './research-history'
import type { Address } from 'viem'

const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
const researchTones = { ready: 'neutral', researching: 'caution', completed: 'positive', failed: 'negative' } satisfies Record<string, Tone>

export function WorkspaceChat({ id, brief, version, owner, contract, isPublic, onRecorded }: {
  id: string; brief?: TaskBrief; version: bigint; owner: Address; contract: Address; isPublic: boolean; onRecorded: () => void;
}) {
  const { address, chainId } = useConnection()
  const identity = useAgentIdentity()
  const registry = useResearchTaskRegistry()
  const versions = useWorkspaceVersions(id, registry.data?.address === contract && version > 0n)
  const [historyOpen, setHistoryOpen] = useState(false)
  const historyId = useId()
  const [drawer, setDrawer] = useState(false)
  const [atBottom, setAtBottom] = useState(true)
  const searchField = useRef<HTMLInputElement>(null)
  const draft = useRef<HTMLTextAreaElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const toast = useToast()
  const own = address?.toLowerCase() === owner.toLowerCase()
  const canAsk = own && !!brief && chainId === bsc.id && identity.data?.status === 'held'
  const chatKey = chatStorageKey(owner, contract, id)
  const chat = useResearchChat(chatKey, own && !!brief, brief ? {
    source: brief.storyId, wallets: brief.publicWallets, papers: brief.sources.includes('academic'),
  } : undefined)
  const lastQuestion = [...chat.messages].reverse().find(message => message.role === 'user')
  const jump = () => { if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight; setAtBottom(true) }

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setHistoryOpen(true); requestAnimationFrame(() => searchField.current?.focus())
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => { if (atBottom && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight }, [chat.messages, chat.streaming, atBottom])

  useEffect(() => {
    if (canAsk && brief && chat.ready && !chat.busy && takeTaskResearch(chatKey)) {
      chat.send(brief.question, undefined, { onlyIfEmpty: true })
    }
  }, [brief, canAsk, chat, chatKey])

  function send() {
    if (!canAsk || chat.busy || !chat.draft.trim()) return
    chat.send()
    jump()
  }

  const evidenceCards = versions.isError
    ? <ErrorState detail={t.product.evidenceUnavailable} onRetry={() => void versions.refetch()} />
    : versions.data?.map((item, index, all) => <EvidenceCard key={item.transaction + item.version} item={item} previous={all[index - 1]}
      onAsk={canAsk ? text => { chat.setDraft((text + '\n\n').slice(0, 6000)); setDrawer(false); requestAnimationFrame(() => draft.current?.focus()) } : undefined} />)

  return <><section className="research-chat">
    <div className="chat-main">
      <header className="chat-header">
        <div className="chat-heading">
          <Link href="/app/research" className="story-link">{t.nav.research}</Link>
          <h1>{brief?.question ?? t.story.taskLabel.replace('{id}', id)}</h1>
          {own && brief && chat.ready && <div role="status"><Badge tone={researchTones[chat.status]}>{copy.runStatus[chat.status]}</Badge></div>}
          {brief && <a className="story-link" href={brief.source} target="_blank" rel="noreferrer">{t.product.readSource}</a>}
        </div>
        <div className="chat-header-actions">
          <Button variant="secondary" aria-expanded={historyOpen} aria-controls={historyId} onClick={() => setHistoryOpen(value => !value)}>{copy.history}</Button>
          <Button variant="secondary" onClick={() => setDrawer(true)}>{t.product.evidence}</Button>
          {own && brief && <a className={buttonStyles({ variant: 'secondary' })} href="#source-evidence">{evidence.title}</a>}
        </div>
      </header>
      <div id={historyId} hidden={!historyOpen} className="chat-history-panel">{historyOpen &&
        <ResearchHistory active={workspacePath(id, contract)} searchRef={searchField} compact />}</div>
      <div className="chat-scroll" ref={viewport} role="region" aria-label={copy.conversation} tabIndex={0} onScroll={event => {
        const node = event.currentTarget
        setAtBottom(node.scrollHeight - node.scrollTop - node.clientHeight < 60)
      }}>
        {!(own && brief) && evidenceCards}
        {own && brief && chat.messages.map((message, index) => <article className="chat-message" data-role={message.role} key={message.id}>
          <header>{message.role === 'user' ? <strong>{copy.you}</strong> : <ResearchAgentLabel>{copy.assistant}</ResearchAgentLabel>}
            {message.at && Number.isFinite(Date.parse(message.at)) && <time dateTime={message.at}>{time.format(new Date(message.at))}</time>}</header>
          <p>{message.text}</p>
          {message.citations?.map((citation, number) => <CitationChip citation={citation} number={citation.number ?? number + 1} key={citation.url + number} />)}
          {message.role === 'assistant' && <div className="chat-message-actions">
            <Button variant="ghost" onClick={async () => {
              try { await navigator.clipboard.writeText(message.text); toast({ title: t.product.messageCopied }) } catch { toast({ title: t.common.copyFailed }) }
            }}>{t.product.copyMessage}</Button>
            {index === chat.messages.length - 1 && lastQuestion && <Button variant="ghost" disabled={chat.busy || !canAsk}
              onClick={() => chat.retry(lastQuestion.id)}>{t.product.regenerate}</Button>}
          </div>}
          {message.role === 'user' && (chat.failed === message.id || !chat.busy && message.awaiting) && <div className="chat-message-actions">
            <span>{chat.failed === message.id && chat.failureReason ? copy.replyErrors[chat.failureReason] : copy.interrupted}</span>
            <Button variant="ghost" disabled={!canAsk || chat.busy} onClick={() => chat.retry(message.id)}>{copy.retry}</Button>
          </div>}
        </article>)}
        {!own || !brief ? <p className="chat-read-only">{copy.readOnly}</p> : !chat.ready ? <LoadingState />
          : !chat.messages.length && <EmptyState title={t.product.noMessages} detail={t.product.noMessagesDetail}
            action={canAsk ? <div className="chat-starters">
              <Button variant="secondary" onClick={() => chat.send(brief.question, undefined, { onlyIfEmpty: true })}>{copy.askTaskQuestion}</Button>
              {t.product.chatPrompts.map(item => <Button key={item} variant="secondary"
              onClick={() => { chat.setDraft(item); draft.current?.focus() }}>{item}</Button>)}</div> : undefined} />}
        {chat.streaming && <article className="chat-message" data-role="assistant"><header><ResearchAgentLabel>{copy.assistant}</ResearchAgentLabel></header><p>{chat.streaming.text}</p></article>}
        {chat.busy && <p className="chat-response-state" role="status">{copy.responding}</p>}
      </div>
      {!atBottom && <Button variant="secondary" className="chat-jump" onClick={jump}>{t.product.latestMessage}</Button>}
      {own && brief && <Gate requires="agentId"><form className="chat-composer" onSubmit={event => { event.preventDefault(); send() }}>
        <div className="chat-composer-box">
          <textarea className="text-input" rows={2} ref={draft} aria-label={copy.composer} placeholder={copy.placeholder}
            value={chat.draft} maxLength={6000} disabled={!chat.ready} onChange={event => chat.setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !chat.busy) {
                event.preventDefault()
                send()
              }
            }} />
          <div className="chat-composer-actions"><StoryVoice onTranscript={text => chat.setDraft((chat.draft + ' ' + text).trim().slice(0, 6000))} />
            {chat.busy ? <Button variant="secondary" onClick={chat.stop}>{copy.stop}</Button>
              : <Button type="submit" disabled={!chat.ready || !chat.draft.trim()}>{t.product.send}</Button>}</div>
        </div>
        {chat.storageError && <p role="alert">{copy.storage}</p>}
        <div className="chat-composer-note"><small>{copy.keyboard}</small><small>{copy.chatAuthorization}</small></div>
      </form></Gate>}
    </div>
    <Drawer title={t.product.evidence} description={t.story.assign} open={drawer} onOpenChange={setDrawer}>
      <Tabs label={t.product.evidence} items={[
        { id: 'hypothesis', label: t.product.hypothesis, content: brief?.hypothesis ? <Card><p>{brief.hypothesis}</p>
          <time dateTime={brief.deadline}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(brief.deadline))}</time></Card> : <p>{t.product.noRecords}</p> },
        { id: 'timeline', label: t.product.evidence, content: brief || versions.data?.length ? <Timeline label={t.product.evidence} items={[
          ...(brief ? [{ id: brief.storyId, title: <a className="story-link" href={brief.source} target="_blank" rel="noreferrer">{t.product.readSource}</a> }] : []),
          ...(versions.data?.map(item => ({ id: item.transaction + item.version, dateTime: item.at, title: <AnchorBadge anchor={item} /> })) ?? []),
        ]} /> : <p>{t.product.noEvidence}</p> },
        { id: 'versions', label: t.product.versions, content: <div className="feature-card"><p>{t.product.evidenceCount} · {version.toString()}</p>
          {evidenceCards}
          {!versions.data?.length && <AnchorBadge />}</div> },
      ]} />
    </Drawer>
  </section>
    {own && brief && <section id="source-evidence"><Gate requires="agentId">
      <SourceEvidencePanel id={id} owner={owner} contract={contract} version={version} source={brief.source} isPublic={isPublic}
        discussion={/^(aave|uniswap|arbitrum)-/.test(brief.storyId)}
        suggestedNotes={chat.busy ? undefined : [...chat.messages].reverse().find(message => message.role === 'assistant')?.text}
        onRecorded={() => { onRecorded(); if (version > 0n) void versions.refetch() }} />
    </Gate></section>}
  </>
}
