'use client'

import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { parseEventLogs, type Address } from 'viem'
import { bsc } from 'viem/chains'
import { usePublicClient } from 'wagmi'
import { AnchorBadge } from '@/components/ui/research-primitives'
import { Button, Card, buttonStyles } from '@/components/ui/primitives'
import { registryActions } from '@/lib/contracts/registry'
import {
  compareSource, evidenceDigest, readSourceEvidence, saveSourceEvidence, sourceEvidenceKey, sourceEvidenceMarkdown,
  sourceSnapshot, type EvidenceRecord, type SourceSnapshot,
} from '@/lib/data/source-evidence'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { t } from '@/locales'
import { evidence } from '@/locales/evidence'

export function SourceEvidencePanel({ id, owner, contract, version, source, suggestedNotes, onRecorded }: {
  id: string; owner: Address; contract: Address; version: bigint; source: string; suggestedNotes?: string; onRecorded: () => void
}) {
  const key = sourceEvidenceKey(owner, contract, id)
  const cache = useQueryClient()
  const saved = useQuery({ queryKey: key, queryFn: () => readSourceEvidence(key), staleTime: Infinity })
  const write = useReviewedWrite()
  const client = usePublicClient({ chainId: bsc.id })
  const [snapshot, setSnapshot] = useState<SourceSnapshot>()
  const [notes, setNotes] = useState('')
  const [questions, setQuestions] = useState('')
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')
  const pending = saved.data?.pending
  const baseline = saved.data?.versions.at(-1)?.snapshot
  const changes = snapshot && baseline ? compareSource(baseline, snapshot) : []
  const markdown = snapshot ? sourceEvidenceMarkdown(snapshot, baseline, notes, questions) : ''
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
    else { setSnapshot(undefined); setNotes(''); setQuestions('') }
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
    const draft = { snapshot, markdown, version: String(version + 1n) }
    await write.submit(evidence.review, { method: 'anchorEvidence', args: [BigInt(id), version, evidenceDigest(markdown)] },
      onRecorded, transaction => store({ ...record, pending: { ...draft, transaction } }))
  }

  return <Card className="feature-card source-evidence">
    <div className="section-heading"><div><h2>{evidence.title}</h2><p>{evidence.introduction}</p></div>
      <Button variant="secondary" disabled={checking || !!pending || saved.isPending} onClick={() => void check()}>{checking ? evidence.checking : evidence.check}</Button>
    </div>
    <p>{evidence.scope}</p>
    {snapshot && <div className="feature-card">
      <h3>{snapshot.title}</h3>
      <p>{evidence.captured} <time dateTime={snapshot.capturedAt}>{new Date(snapshot.capturedAt).toLocaleString()}</time> · {evidence.posts} {snapshot.postCount}</p>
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
    {!!saved.data?.versions.length && <div className="feature-card"><h3>{evidence.history}</h3>
      {[...saved.data.versions].reverse().map(item => <div className="show-controls" key={item.version}>
        <strong>{t.product.version} {item.version}</strong>
        <AnchorBadge anchor={{ digest: evidenceDigest(item.markdown), transaction: item.transaction }} />
        <Link className={buttonStyles({ variant: 'secondary' })}
          href={`/reports/new?task=${id}&version=${item.version}`}>{evidence.publish}</Link>
      </div>)}
    </div>}
  </Card>
}
