'use client'

import { useId, useState } from 'react'
import { type Address } from 'viem'
import { bsc } from 'viem/chains'
import { useConnection, useReadContract } from 'wagmi'
import { Badge, Button, Card, ErrorState, LoadingState } from '@/components/ui/primitives'
import { registryActions } from '@/lib/contracts/registry'
import type { TaskBrief } from '@/lib/data/research-task'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { useWorkspaceVersions } from '@/lib/data/workspace-hooks'
import { locale } from '@/locales'
import { hypothesisCopy as copy } from '@/locales/hypothesis'

const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })

function localDateTime(iso?: string) {
  if (!iso) return ''
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function HypothesisReview({ id, contract, owner, version, brief }: {
  id: string; contract: Address; owner: Address; version: bigint; brief?: TaskBrief;
}) {
  const formId = useId()
  const { address, chainId } = useConnection()
  const registry = useResearchTaskRegistry()
  const write = useReviewedWrite()
  const [claim, setClaim] = useState(brief?.hypothesis ?? '')
  const [due, setDue] = useState(localDateTime(brief?.deadline))
  const [verdict, setVerdict] = useState(0)
  const reviewer = registry.data?.reviewer
  const supported = !!reviewer && registry.data?.address === contract
  const own = address?.toLowerCase() === owner.toLowerCase()
  const reviewing = !!reviewer && address?.toLowerCase() === reviewer.toLowerCase()
  const task = BigInt(id)
  const query = useReadContract({ abi: registryActions, address: contract, chainId: bsc.id,
    functionName: 'hypotheses', args: [task], query: { enabled: supported, refetchInterval: 30000 } })
  const [registeredClaim = '', deadline = 0n, outcome = 0, evidenceVersion = 0n] = query.data ?? []
  const evidence = useReadContract({ abi: registryActions, address: contract, chainId: bsc.id,
    functionName: 'evidenceTimestamp', args: [task, version], query: { enabled: supported && reviewing && deadline > 0n && outcome === 0 && version > 0n } })
  const versions = useWorkspaceVersions(id, supported && reviewing && deadline > 0n && outcome === 0 && version > 0n)
  const draft = claim.trim()
  const dueAt = Date.parse(due)
  const now = Date.now()
  const canRegister = !!draft && new TextEncoder().encode(draft).length <= 300 && dueAt >= now + 3_600_000 && dueAt <= now + 30 * 86_400_000
  const canResolve = outcome === 0 && !!evidence.data && evidence.data >= deadline
    && versions.data?.some(item => BigInt(item.version) === version && (item.markdown || item.content))
  const ready = chainId === bsc.id && !write.busy
  const refresh = () => { void query.refetch() }

  if (!supported) return null
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState detail={copy.unavailable} onRetry={refresh} />
  if (!deadline && (!own || reviewing)) return null

  return <Card>
    <h2>{copy.title}</h2>
    {deadline > 0n ? <>
      <p>{registeredClaim}</p>
      <Badge>{copy.outcomes[outcome] ?? copy.pending}</Badge>
      <p>{copy.date} <time dateTime={new Date(Number(deadline) * 1000).toISOString()}>{dateTime.format(Number(deadline) * 1000)}</time></p>
      {evidenceVersion > 0n ? <p>{copy.evidenceVersion} {evidenceVersion.toString()}</p> : own && <p>{copy.authorHelp}</p>}
      {reviewing && outcome === 0 && <form className="feature-card" onSubmit={event => {
        event.preventDefault()
        if (ready && canResolve && verdict > 0) void write.submit(copy.review, { method: 'resolveHypothesis', args: [task, verdict, version] }, refresh)
      }}>
        <p>{copy.reviewerHelp}</p>
        {canResolve ? <p>{copy.evidenceVersion} {version.toString()}</p> : <p>{copy.needsEvidence}</p>}
        <fieldset><legend>{copy.verdict}</legend>
          {copy.outcomes.slice(1).map((label, index) => <label key={label}>
            <input type="radio" name={formId} checked={verdict === index + 1} onChange={() => setVerdict(index + 1)} /> {label}
          </label>)}
        </fieldset>
        <Button type="submit" disabled={!ready || !canResolve || verdict === 0}>{copy.review}</Button>
      </form>}
    </> : <form className="feature-card" onSubmit={event => {
      event.preventDefault()
      if (ready && canRegister) void write.submit(copy.register, { method: 'registerHypothesis', args: [task, draft, BigInt(Math.floor(dueAt / 1000))] }, refresh)
    }}>
      <label htmlFor={formId + '-claim'}>{copy.claim}</label>
      <textarea className="text-input" id={formId + '-claim'} aria-describedby={formId + '-claim-help'} rows={2} maxLength={240} value={claim} onChange={event => setClaim(event.target.value)} />
      <small id={formId + '-claim-help'}>{copy.claimHelp}</small>
      <label htmlFor={formId + '-due'}>{copy.date}</label>
      <input className="text-input" id={formId + '-due'} type="datetime-local" aria-describedby={formId + '-due-help'} value={due} onChange={event => setDue(event.target.value)} />
      <small id={formId + '-due-help'}>{copy.dateHelp}</small>
      <Button type="submit" disabled={!ready || !canRegister}>{copy.register}</Button>
    </form>}
    {write.error && <p role="alert">{write.errorText}</p>}
  </Card>
}
