'use client'

import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { Address } from 'viem'
import { bsc } from 'viem/chains'
import { useWalletClient } from 'wagmi'
import { monitorMessage, type MonitorIntent, type MonitorView } from '../../../backend/research/monitor-model'
import { Button, Card } from '@/components/ui/primitives'
import { request } from '@/lib/data/hooks'
import type { SourceSnapshot } from '@/lib/data/source-evidence'
import { evidence } from '@/locales/evidence'
import { locale, t } from '@/locales'

const format = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
const copy = evidence.monitor

export function SourceMonitor({ id, contract, control }: {
  id: string; contract: Address;
  control?: { owner: Address; source: string; days: MonitorIntent['days']; onReview: (snapshot: SourceSnapshot) => void }
}) {
  const wallet = useWalletClient({ chainId: bsc.id })
  const path = '/api/research-monitor/' + encodeURIComponent(id)
  const data = useQuery({ queryKey: ['research-monitor', contract, id], refetchInterval: 60_000,
    queryFn: ({ signal }) => request<MonitorView>(path, signal) })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function change(action: MonitorIntent['action']) {
    if (!control || !wallet.data || busy) return
    setBusy(true)
    setError(false)
    try {
      const intent = { action, source: control.source, days: control.days, issued: Date.now() }
      const signature = await wallet.data.signMessage({
        account: control.owner, message: monitorMessage(location.origin, contract, id, control.owner, intent),
      })
      const response = await fetch(path, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...intent, owner: control.owner, signature }),
      })
      if (!response.ok) throw new Error('Monitoring unavailable')
      void data.refetch()
    } catch { setError(true) }
    finally { setBusy(false) }
  }

  const view = data.data
  if (!view?.available || (!control && !view.status)) return null
  return <Card className="feature-card source-monitor">
    <div><h2>{copy.title}</h2><p>{copy.description}</p></div>
    {view.status && <p role="status"><strong>{copy[view.status]}</strong>{view.endsAt && <> · {copy.endedAt} {format.format(view.endsAt)}</>}</p>}
    {view.activity ? <p>{evidence.captured} {format.format(view.activity.checkedAt)}{view.activity.failed && <> · {copy.failed}</>}</p>
      : view.status === 'running' && <p>{copy.waiting}</p>}
    {!!view.activity?.history.length && <ul className="collection-list">
      {[...view.activity.history].reverse().map(item => <li key={item.capturedAt} className="show-controls">
        <time dateTime={item.capturedAt}>{format.format(new Date(item.capturedAt))}</time>
        <a className="story-link" href={item.url} rel="noreferrer" target="_blank">{item.source}</a>
        <span>{evidence.posts} {item.postCount}</span>
        {control && <Button variant="secondary" onClick={() => control.onReview(item)}>{copy.review}</Button>}
      </li>)}
    </ul>}
    {control && <Button variant={view.status === 'running' ? 'secondary' : 'primary'} disabled={busy || !wallet.data}
      onClick={() => void change(view.status === 'running' ? 'stop' : 'start')}>
      {busy ? t.tx.wait : view.status === 'running' ? copy.stop : copy.start}
    </Button>}
    {error && <p role="alert">{copy.error}</p>}
  </Card>
}
