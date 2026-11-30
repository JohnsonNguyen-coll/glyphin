'use client'

import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { parseEventLogs, type Address } from 'viem'
import { bsc } from 'viem/chains'
import { usePublicClient, useWalletClient } from 'wagmi'
import { AnchorBadge } from '@/components/ui/research-primitives'
import { Button, Card, buttonStyles } from '@/components/ui/primitives'
import { Modal } from '@/components/ui/overlays'
import { registryActions } from '@/lib/contracts/registry'
import { shareEvidenceMessage } from '@/lib/data/public-evidence'
import { observationMarkdown, type ResearchObservation } from '@/lib/data/research-observations'
import {
  compareSource, evidenceDigest, readSourceEvidence, saveSourceEvidence, sourceEvidenceKey, sourceEvidenceMarkdown,
  sourceSnapshot, type EvidenceRecord, type SourceSnapshot, type SubmittedEvidence,
} from '@/lib/data/source-evidence'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { t } from '@/locales'
import { evidence } from '@/locales/evidence'
import { observations } from '@/locales/observations'
import { ResearchDataTools } from './research-data-tools'
import { SourceMonitor } from './source-monitor'

export function SourceEvidencePanel({ id, owner, contract, version, source, isPublic, days, discussion, suggestedNotes, onRecorded }: {
  id: string; owner: Address; contract: Address; version: bigint; source: string; isPublic: boolean;
  days: 7 | 14 | 30; discussion: boolean; suggestedNotes?: string; onRecorded: () => void
}) {
  const key = sourceEvidenceKey(owner, contract, id)
  const cache = useQueryClient()
  const saved = useQuery({ queryKey: key, queryFn: () => readSourceEvidence(key), staleTime: Infinity })
  const write = useReviewedWrite()
  const client = usePublicClient({ chainId: bsc.id })
  const wallet = useWalletClient({ chainId: bsc.id })
  const [snapshot, setSnapshot] = useState<SourceSnapshot>()
  const [notes, setNotes] = useState('')
  const [questions, setQuestions] = useState('')
  const [observed, setObserved] = useState<ResearchObservation[]>([])
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  const [sharing, setSharing] = useState<SubmittedEvidence>()
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState(false)
  const [shared, setShared] = useState('')
  const pending = saved.data?.pending
  const baseline = saved.data?.versions.at(-1)?.snapshot
  const changes = snapshot && baseline ? compareSource(baseline, snapshot) : []
  const markdown = snapshot ? [sourceEvidenceMarkdown(snapshot, baseline, notes, questions),
    ...observed.map(observationMarkdown)].join('\n\n') : ''
  const receipt = useQuery({
    queryKey: ['source-evidence-receipt', pending?.transaction],
    enabled: !!pending && !!client,
    staleTime: Infinity,
    queryFn: () => client!.waitForTransactionReceipt({ hash: pending!.transaction, confirmations: 2, timeout: 35_000 }),
  })

  function store(record: EvidenceRecord) {
    try { saveSourceEvidence(key, record) }
    catch { setMessage(evidence.storageFailed) }
    cache.setQueryData(key, record)
  }

  // Resume a broadcast transaction after a reload and keep the report text only for a matching event.
  useEffect(() => {
    if (!pending || !receipt.data || !saved.data) return
    const confirmed = receipt.data
    const events = parseEventLogs({ abi: registryActions, eventName: 'EvidenceAnchored', logs: confirmed.logs })
    const digest = evidenceDigest(pending.markdown)
    const match = confirmed.status === 'success' && events.some(log =>
      log.address.toLowerCase() === contract.toLowerCase() && log.args.publisher.toLowerCase() === owner.toLowerCase() &&
      log.args.taskId === BigInt(id) && log.args.version === BigInt(pending.version) && log.args.digest === digest)
    const record = {
      versions: match ? [...saved.data.versions.filter(item => item.version !== pending.version),
        { ...pending, transaction: confirmed.transactionHash }] : saved.data.versions,
    }
    if (!match) setMessage(evidence.receiptFailed)
    else { setSnapshot(undefined); setNotes(''); setQuestions(''); setObserved([]) }
    store(record)
    onRecorded()
  }, [pending, receipt.data, saved.data, contract, owner, id, onRecorded])

  async function check() {
    setChecking(true)
    setMessage('')
    setSnapshot(undefined)
    try {
      const response = await fetch('/api/research-source?' + new URLSearchParams({ url: source }))
      if (response.status === 400) { setMessage(evidence.unsupported); return }
      if (!response.ok) throw new Error('Source unavailable')
      setSnapshot(sourceSnapshot.parse(await response.json()))
    } catch { setMessage(evidence.failed) }
    finally { setChecking(false) }
  }

  async function anchor() {
    if (!snapshot || !saved.data || pending || write.contract?.toLowerCase() !== contract.toLowerCase()) return
    setMessage('')
    const record = saved.data
    try { saveSourceEvidence(key, record) }
    catch { setMessage(evidence.storageFailed); return }
    const draft = { snapshot, markdown, version: String(version + 1n), sources: [...new Set(observed.map(item => item.source))] }
    await write.submit(evidence.review, { method: 'anchorEvidence', args: [BigInt(id), version, evidenceDigest(markdown)] },
      onRecorded, transaction => store({ ...record, pending: { ...draft, transaction } }))
  }

  async function share() {
    if (!sharing || !isPublic || shareBusy || !wallet.data || write.contract?.toLowerCase() !== contract.toLowerCase()) return
    setShareBusy(true)
    setShareError(false)
    try {
      const intent = { version: sharing.version, transaction: sharing.transaction, markdown: sharing.markdown, owner, expires: Date.now() + 180000 }
      const signature = await wallet.data.signMessage({ account: owner, message: shareEvidenceMessage(location.origin, contract, id, intent) })
      const result = await fetch('/api/research-versions/' + id, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...intent, signature }),
      })
      if (!result.ok) throw new Error('Publication unavailable')
      setShared(evidence.shareSuccess)
      setSharing(undefined)
      onRecorded()
    } catch { setShareError(true) }
    finally { setShareBusy(false) }
  }

  return <Card className="feature-card source-evidence">
    <div className="section-heading"><div><h2>{evidence.title}</h2><p>{evidence.introduction}</p></div>
      <Button variant="secondary" disabled={checking || !!pending || saved.isPending} onClick={() => void check()}>{checking ? evidence.checking : evidence.check}</Button>
    </div>
    <p>{discussion ? evidence.scope : evidence.articleScope}</p>
    {discussion && isPublic && write.contract?.toLowerCase() === contract.toLowerCase() && <SourceMonitor id={id} contract={contract}
      control={pending ? undefined : { owner, source, days, onReview: observation => {
        setMessage('')
        setSnapshot(observation)
      } }} />}
    {snapshot && <div className="feature-card">
      <h3>{snapshot.title}</h3>
      <p>{evidence.captured} <time dateTime={snapshot.capturedAt}>{new Date(snapshot.capturedAt).toLocaleString()}</time>
        {'postCount' in snapshot && <> · {evidence.posts} {snapshot.postCount}</>}</p>
      {!baseline ? <p>{evidence.initial}</p> : changes.length ? <dl className="tx-details">{changes.map(item => <div key={item.key}>
        <dt>{item.key}</dt><dd>{item.previous ?? evidence.unavailable} → {item.current ?? evidence.unavailable}</dd>
      </div>)}</dl> : <p>{evidence.unchanged}</p>}
      <div className="feature-form">
        <label>{evidence.findings}<textarea className="text-input" rows={4} maxLength={12000} value={notes}
          disabled={!!pending} onChange={event => setNotes(event.target.value)} /></label>
        {suggestedNotes && <Button variant="ghost" disabled={!!pending} onClick={() => setNotes(suggestedNotes.slice(0, 12000))}>{evidence.fromAnswer}</Button>}
        <label>{evidence.questions}<textarea className="text-input" rows={2} maxLength={6000} value={questions}
          disabled={!!pending} onChange={event => setQuestions(event.target.value)} /></label>
      </div>
      {!pending && <details><summary>{observations.title}</summary>
        <ResearchDataTools onAttach={result => {
          const other = observed.filter(item => item.source !== result.source)
          if (other.length >= 8) return false
          setObserved([...other, result])
          return true
        }} />
      </details>}
      {observed.map(item => <div className="show-controls" key={item.source}>
        <a href={item.source} target="_blank" rel="noreferrer" className="story-link">{item.kind === 'spot' ? item.symbol : item.address}</a>
        <Button variant="ghost" disabled={!!pending} onClick={() => setObserved(current => current.filter(value => value.source !== item.source))}>{observations.remove}</Button>
      </div>)}
      <details><summary>{evidence.preview}</summary><pre className="source-evidence-preview">{markdown}</pre></details>
      <p>{evidence.privacy}</p>
      <Button disabled={!saved.data || !!pending || write.busy || write.contract?.toLowerCase() !== contract.toLowerCase()}
        onClick={() => void anchor()}>{evidence.review}</Button>
    </div>}
    {pending && <div role="status"><p>{evidence.pending}</p>
      <div className="show-controls">
        <a className="story-link" href={`https://bscscan.com/tx/${pending.transaction}`} target="_blank" rel="noreferrer">{t.common.explorer}</a>
        {receipt.isError && <Button variant="secondary" onClick={() => void receipt.refetch()}>{t.story.checkReceipt}</Button>}
      </div>
    </div>}
    {(message || write.error || saved.isError) && <p role="alert">{message || (saved.isError ? evidence.storageFailed : write.errorText)}</p>}
    {shared && <p role="status">{shared}</p>}
    {!!saved.data?.versions.length && <div className="feature-card"><h3>{evidence.history}</h3>
      {[...saved.data.versions].reverse().map(item => <div className="show-controls" key={item.version}>
        <strong>{t.product.version} {item.version}</strong>
        <AnchorBadge anchor={{ digest: evidenceDigest(item.markdown), transaction: item.transaction }} />
        {isPublic && <Button variant="secondary" onClick={() => { setSharing(item); setShareError(false); setShared('') }}>{evidence.share}</Button>}
        <Link className={buttonStyles({ variant: 'secondary' })}
          href={`/app/reports/new?task=${id}&version=${item.version}`}>{evidence.publish}</Link>
      </div>)}
    </div>}
    <Modal open={!!sharing} dismissible={!shareBusy} title={evidence.shareTitle} description={evidence.shareDetail}
      onOpenChange={open => { if (!open) setSharing(undefined) }}>
      <pre className="source-evidence-preview source-evidence-public-preview">{sharing?.markdown}</pre>
      {shareError && <p role="alert">{evidence.shareFailed}</p>}
      <Button disabled={shareBusy || !wallet.data} onClick={() => void share()}>{shareBusy ? t.tx.wait : evidence.share}</Button>
    </Modal>
  </Card>
}
