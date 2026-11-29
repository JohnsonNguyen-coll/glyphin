'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useConnection } from 'wagmi'
import { useAgentIdentity } from '@/lib/data/hooks'
import { useStory } from '@/lib/data/feed-hooks'
import { useSaveBrief } from '@/lib/data/briefs'
import { t } from '@/lib/i18n'
import { AGENT_ID_GUIDE } from '@/lib/data/network'
import { useWalletDialog } from '@/components/wallet-dialog'
import { Badge, Button, buttonStyles, Card, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'

export function StoryView({ id, focusAssignment }: { id: string; focusAssignment: boolean }) {
  const story = useStory(id)
  const identity = useAgentIdentity()
  const { address } = useConnection()
  const openWallet = useWalletDialog()
  const [question, setQuestion] = useState('')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(false)
  const save = useSaveBrief()
  const heading = useRef<HTMLHeadingElement>(null)
  const isReady = !!story.data

  useEffect(() => { if (isReady && focusAssignment) heading.current?.focus() }, [isReady, focusAssignment])

  if (story.isPending) return <Card><LoadingState /></Card>
  if (story.isError) return <Card><ErrorState detail={t.feed.failed} onRetry={() => void story.refetch()} /></Card>
  if (!story.data) return <EmptyState title={t.tracking.storyMissing} detail={t.feed.emptyText} action={<Link href="/feed" className={buttonStyles()}>{t.common.back}</Link>} />
  const source = story.data
  const allowed = identity.data?.status === 'held'

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!address || !allowed || !question.trim() || saved) return
    try {
      save(address, { id: crypto.randomUUID(), title: question.trim(), source: source.url })
      setSaved(true)
    } catch { setError(true) }
  }

  return <div className="story-layout">
    <section><Link className="button button-ghost" href="/feed">{t.common.back}</Link>
      <div className="news-tags"><Badge>{t.home.categories[source.category]}</Badge><span>{source.source}</span></div>
      <h1>{source.title}</h1>
      {source.summary && <p className="story-summary"><a href={source.url} target="_blank" rel="noreferrer">{source.summary}</a></p>}
      <p className="news-caption">{source.summary ? source.summarizedByAI ? t.home.summarized : t.home.excerpt : t.home.summaryMissing}</p>
      <a className={buttonStyles({ variant: 'secondary' })} href={source.url} target="_blank" rel="noreferrer">{t.home.read}</a>
    </section>
    <Card>
      <h2 id="assign" ref={heading} tabIndex={-1}>{t.tracking.assign}</h2>
      <p>{t.tracking.assignDetail}</p>
      {!address ? <Button onClick={openWallet}>{t.wallet.connect}</Button>
        : identity.isPending ? <p role="status">{t.wallet.checking}</p>
          : identity.isError ? <ErrorState detail={t.wallet.unknown} onRetry={() => void identity.refetch()} />
            : !allowed ? <a className={buttonStyles()} href={AGENT_ID_GUIDE} target="_blank" rel="noreferrer">{t.wallet.getId}</a>
              : <form className="assign-form" onSubmit={submit}>
                <label>{t.tracking.question}<textarea className="text-input" rows={4} maxLength={1200} required value={question} onChange={event => setQuestion(event.target.value)} /></label>
                <Button type="submit" disabled={saved || !question.trim()}>{t.tracking.save}</Button>
                {saved && <p role="status">{t.tracking.saved} <Link className="story-link" href="/research">{t.nav.research}</Link></p>}
                {error && <p role="alert">{t.common.unexpected}</p>}
              </form>}
    </Card>
  </div>
}
