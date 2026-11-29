'use client'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useConnection } from 'wagmi'
import { useSavedBriefs } from '@/lib/data/briefs'
import { useResearchChat } from '@/lib/data/chat'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useWorkspaceVersions } from '@/lib/data/workspace-hooks'
import { workspacePath, type TaskBrief } from '@/lib/data/research-task'
import { useToast } from '@/components/ui/feedback'
import { Drawer, Tabs } from '@/components/ui/overlays'
import { Button, Card, EmptyState, ErrorState, StatusDot, buttonStyles } from '@/components/ui/primitives'
import { AnchorBadge, CitationChip, Timeline } from '@/components/ui/research-primitives'
import { StoryVoice } from '@/components/story-voice'
import { locale, t } from '@/locales'
import { Gate } from './gate'
import { EvidenceCard } from './evidence-card'
import type { Address } from 'viem'

export function WorkspaceChat({ id, brief, version, owner, contract }: {
  id: string; brief?: TaskBrief; version: bigint; owner: Address; contract: Address;
}) {
  const { address } = useConnection()
  const records = useSavedBriefs()
  const registry = useResearchTaskRegistry()
  const versions = useWorkspaceVersions(id, registry.data?.address === contract && version > 0n)
  const [side, setSide] = useState(true)
  const [mobile, setMobile] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState('')
  const [prompt, setPrompt] = useState('')
  const [atBottom, setAtBottom] = useState(true)
  const searchField = useRef<HTMLInputElement>(null)
  const draft = useRef<HTMLTextAreaElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const toast = useToast()
  const own = address?.toLowerCase() === owner.toLowerCase()
  const chat = useResearchChat(owner + ':' + contract + ':' + id, brief?.storyId ?? '', brief ? { source: t.story.original, url: brief.source } : undefined)
  const last = [...chat.messages].reverse().find(message => message.role === 'user')
  const tasks = records.data?.filter(record => record.task && record.title.toLowerCase().includes(search.toLowerCase())).slice(0, 50) ?? []
  const dayStart = new Date().setHours(0, 0, 0, 0)
  const taskGroups = [
    { label: t.product.today, items: tasks.filter(record => record.createdAt && Date.parse(record.createdAt) >= dayStart) },
    { label: t.product.week, items: tasks.filter(record => record.createdAt && Date.parse(record.createdAt) < dayStart && Date.parse(record.createdAt) >= dayStart - 6 * 86400000) },
    { label: t.product.earlier, items: tasks.filter(record => !record.createdAt || Date.parse(record.createdAt) < dayStart - 6 * 86400000) },
  ]
  const jump = () => { if (viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight; setAtBottom(true) }

  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)')
    const update = () => { setMobile(media.matches); setSide(!media.matches) }
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setSide(true); requestAnimationFrame(() => searchField.current?.focus())
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  useEffect(() => { if (atBottom && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight }, [chat.messages, atBottom])

  function send() {
    if (!own || chat.busy || !prompt.trim()) return
    void chat.send(prompt)
    setPrompt('')
    jump()
  }

  const history = <div className="chat-history-content">
      <Link href="/feed" className={buttonStyles({ variant: 'secondary' })}>{t.product.newTask}</Link>
      <input className="text-input" type="search" ref={searchField} value={search} onChange={e => setSearch(e.target.value)} placeholder={t.product.searchTasks} aria-label={t.product.searchTasks} />
      {records.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void records.refetch()} /> : tasks.length ? taskGroups.filter(group => group.items.length).map(group => <section key={group.label}><h2 className="chat-group-heading">{group.label}</h2><ul>
        {group.items.map(record => record.task && <li key={record.id}>
          <Link title={record.title} href={workspacePath(record.task.id, record.task.contract)} aria-current={record.task.id === id ? 'page' : undefined}>
            <StatusDot label={record.title} tone="neutral" />
          </Link>
        </li>)}
      </ul></section>) : <p>{t.product.noTasks}</p>}
    </div>

  return <section className="research-chat" data-sidebar={side && !mobile}>
    {mobile ? <Drawer title={t.product.history} description={t.product.searchTasks} open={side} onOpenChange={setSide}>{history}</Drawer>
      : side && <aside className="chat-sidebar">{history}</aside>}
    <div className="chat-main">
      <header className="chat-header">
        <Button variant="secondary" aria-expanded={side} onClick={() => setSide(value => !value)}>{t.product.history}</Button>
        <h1>{brief?.question ?? t.story.taskLabel.replace('{id}', id)}</h1>
        <Button variant="secondary" onClick={() => setDrawer(true)}>{t.product.evidence}</Button>
      </header>
      <div className="chat-scroll" ref={viewport} onScroll={event => {
        const node = event.currentTarget
        setAtBottom(node.scrollHeight - node.scrollTop - node.clientHeight < 60)
      }}>
        {versions.isError && <ErrorState detail={t.product.evidenceUnavailable} onRetry={() => void versions.refetch()} />}
        {versions.data?.map((item, index, all) => <EvidenceCard key={item.transaction + item.version} item={item} previous={all[index - 1]}
          onAsk={own && brief ? text => { setPrompt(text + '\n\n'); draft.current?.focus() } : undefined} />)}
        {own && brief && chat.messages.map((message, index) => <article className="chat-message" data-role={message.role} key={message.id}>
          <p>{message.text}</p>
          {message.citations?.map((citation, number) => <CitationChip citation={citation} number={number + 1} key={citation.url} />)}
          {message.role === 'assistant' && <div className="chat-message-actions">
            <Button variant="ghost" onClick={async () => {
              try { await navigator.clipboard.writeText(message.text); toast({ title: t.product.messageCopied }) } catch { toast({ title: t.common.copyFailed }) }
            }}>{t.product.copyMessage}</Button>
            {index === chat.messages.length - 1 && last && <Button variant="ghost" disabled={chat.busy} onClick={() => void chat.send(last.text, true)}>{t.product.regenerate}</Button>}
          </div>}
        </article>)}
        {!own || !brief ? <EmptyState title={t.product.noMessages} detail={t.story.localOnly} />
          : !chat.messages.length && <EmptyState title={t.product.noMessages} detail={t.product.noMessagesDetail}
            action={<div className="show-controls">{t.product.chatPrompts.map(item => <Button key={item} variant="secondary" onClick={() => { setPrompt(item); draft.current?.focus() }}>{item}</Button>)}</div>} />}
        {chat.busy && <p role="status">{t.common.loading}</p>}
        {chat.error && <ErrorState detail={t.product.agentUnavailable} onRetry={() => void chat.send(chat.error!, true)} />}
      </div>
      {!atBottom && <Button variant="secondary" className="chat-jump" onClick={jump}>{t.product.latestMessage}</Button>}
      {own && brief && <Gate requires="agentId"><form className="chat-composer" onSubmit={event => { event.preventDefault(); send() }}>
        <textarea className="text-input" rows={2} ref={draft} aria-label={t.product.ask} placeholder={t.product.ask}
          value={prompt} maxLength={6000} onChange={e => setPrompt(e.target.value)}
          onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); send() } }} />
        <div className="show-controls"><StoryVoice onTranscript={text => setPrompt(value => (value + ' ' + text).trim().slice(0, 6000))} />
          <a className="badge" href={brief.source} target="_blank" rel="noreferrer">{t.product.readSource}</a>
          <Button type="submit" disabled={chat.busy || !prompt.trim()}>{t.product.send}</Button></div>
        <small>{t.footer.disclaimer}</small>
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
        { id: 'versions', label: t.product.versions, content: <Card className="feature-card"><p>{t.product.evidenceCount} · {version.toString()}</p>
          {versions.data?.map(item => <AnchorBadge key={item.transaction + item.version} anchor={item} />)}
          {!versions.data?.length && <AnchorBadge />}</Card> },
      ]} />
    </Drawer>
  </section>
}
