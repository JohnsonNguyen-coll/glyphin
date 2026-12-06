'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { encodeAbiParameters, getAddress, keccak256, parseAbiParameters, stringToHex } from 'viem'
import { bsc } from 'viem/chains'
import { usePublicClient, useConnection, useWalletClient } from 'wagmi'
import { useAnalyst } from '@/lib/data/catalog-hooks'
import { request } from '@/lib/data/hooks'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { publishMessage, reportDraftSchema } from '@/lib/data/publication'
import { readSourceEvidence, sourceEvidenceKey } from '@/lib/data/source-evidence'
import { registryActions } from '@/lib/contracts/registry'
import { Button, Card, ErrorState, LoadingState } from '@/components/ui/primitives'
import { ProgressBar, Stepper } from '@/components/ui/research-primitives'
import { RiskBanner } from '@/components/risk-banner'
import { t } from '@/locales'
import { evidence } from '@/locales/evidence'
import { reportCheckout } from '@/locales/report-checkout'
import { Gate } from './gate'

const steps = Object.entries(t.system.steps).map(([id, label]) => ({ id, label }))
const fields = { title: '', teaser: '', taskId: '', version: '', anchorTransaction: '', markdown: '', sources: '', price: '', duration: '30', category: '' }

type EvidenceSeed = { task: string; version: string }

function Publisher({ seed }: { seed?: EvidenceSeed }) {
  const { address } = useConnection()
  const config = useQuery({ queryKey: ['publication-config'], queryFn: ({ signal }) => request<{ threshold: number | null }>('/api/report-publication', signal) })
  const requiresTrackRecord = (config.data?.threshold ?? 0) > 0
  const profile = useAnalyst(requiresTrackRecord ? address ?? '' : '')
  const registry = useResearchTaskRegistry()
  const client = usePublicClient({ chainId: bsc.id })
  const wallet = useWalletClient({ chainId: bsc.id })
  const write = useReviewedWrite()
  const [step, setStep] = useState(0)
  const [values, setValues] = useState(fields)
  const [message, setMessage] = useState('')
  const [published, setPublished] = useState('')
  const [busy, setBusy] = useState(false)
  const [seedStatus, setSeedStatus] = useState<'loaded' | 'missing'>()
  const threshold = config.data?.threshold
  const accuracy = profile.data?.accuracy
  const contractAddress = registry.data?.address
  useEffect(() => {
    if (!seed || !address || !contractAddress) return
    try {
      const record = readSourceEvidence(sourceEvidenceKey(address, contractAddress, seed.task))
      const version = record.versions.find(item => item.version === seed.version)
      if (version) {
        setValues({
          ...fields, title: version.snapshot.title.slice(0, 160), taskId: seed.task, version: seed.version,
          markdown: version.markdown, anchorTransaction: version.transaction, sources: [version.snapshot.url, ...(version.sources ?? [])].join('\n'),
        })
        setSeedStatus('loaded')
        return
      }
    } catch { /* The publisher can still enter a draft manually. */ }
    setValues({ ...fields, taskId: seed.task, version: seed.version })
    setSeedStatus('missing')
  }, [seed, address, contractAddress])
  if (config.isPending || registry.isPending || (requiresTrackRecord && profile.isPending)) return <LoadingState />
  if (config.isError || registry.isError || (requiresTrackRecord && profile.isError)) return <ErrorState detail={t.product.thresholdMissing}
    onRetry={() => { void config.refetch(); void registry.refetch(); if (requiresTrackRecord) void profile.refetch() }} />
  if (threshold === null || threshold === undefined || !registry.data?.address) return <Card><p>{t.product.thresholdMissing}</p></Card>
  if (threshold > 0 && (accuracy === undefined || accuracy < threshold)) return <Card><h2>{t.product.threshold}</h2><ProgressBar label={t.product.nextTier} value={accuracy ?? 0} max={threshold} /><p>{threshold}%</p></Card>
  const assign = (field: keyof typeof fields, value: string) => setValues(current => ({ ...current, [field]: value }))
  const input = (field: keyof typeof fields, label: string, multiline = false) => <label>{label}{multiline
    ? <textarea className="text-input" rows={field === 'markdown' ? 12 : 3} required={field !== 'sources'} value={values[field]} onChange={e => assign(field, e.target.value)} />
    : <input className="text-input" required={field !== 'anchorTransaction'} value={values[field]} onChange={e => assign(field, e.target.value)} />}</label>

  async function publish() {
    setMessage('')
    const parsed = reportDraftSchema.safeParse({ ...values, anchorTransaction: values.anchorTransaction.trim() || undefined,
      duration: Number(values.duration), sources: values.sources.split(/\s+/).filter(Boolean) })
    const contract = registry.data?.address
    if (!parsed.success || !address || !client || !wallet.data || !contract) { setMessage(t.product.invalid); return }
    setBusy(true)
    try {
      const draft = parsed.data
      const tuple = [BigInt(draft.taskId), BigInt(draft.version)] as const
      const id = keccak256(encodeAbiParameters(parseAbiParameters('uint256, uint64'), tuple))
      const evidence = await client.readContract({ address: contract, abi: registryActions, functionName: 'evidence', args: tuple })
      if (evidence !== keccak256(stringToHex(draft.markdown))) { setMessage(t.product.evidenceUnavailable); return }
      const finish = async () => {
        try {
          const expires = Date.now() + 180000
          const signature = await wallet.data!.signMessage({ account: address, message: publishMessage(location.origin, draft, id, address, expires) })
          const response = await fetch('/api/report-publication', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, draft, address, expires, signature }) })
          if (!response.ok) throw new Error('Metadata unavailable')
          setPublished(id)
        } catch { setMessage(t.product.publisherMissing) }
      }
      const seller = await client.readContract({ address: contract, abi: registryActions, functionName: 'sellers', args: [id] })
      if (getAddress(seller) === getAddress(address)) await finish()
      else await write.submit(t.product.publish, { method: 'publishReport', args: [...tuple] }, () => { void finish() })
    } catch { setMessage(t.common.unexpected) }
    finally { setBusy(false) }
  }
  if (published) return <Card role="status"><Link className="story-link" href={'/app/reports/' + published}>{t.product.previewReport}</Link></Card>
  return <Card className="publish-card"><Stepper label={t.product.publish} steps={steps} activeIndex={step} />
    {seedStatus && <p role="status">{seedStatus === 'loaded' ? evidence.draftLoaded : evidence.draftMissing}</p>}
    <form className="feature-form" onSubmit={event => { event.preventDefault(); step < 3 ? setStep(step + 1) : void publish() }}>
      {step === 0 && <>{input('title',t.product.reportTitle)}{input('teaser',t.product.teaser,true)}{input('category',t.product.category)}
        {input('taskId',t.product.taskId)}{input('version',t.product.version)}{input('anchorTransaction', reportCheckout.anchorTransaction)}</>}
      {step === 1 && <>{input('markdown',t.product.markdown,true)}{input('sources',t.product.references,true)}</>}
      {step === 2 && <>{input('price',t.product.price)}{input('duration',t.product.accessDuration)}</>}
      {step === 3 && <><h2>{values.title}</h2><p>{values.teaser}</p><strong>{values.price} USDC</strong></>}
      <div className="show-controls">{step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}>{t.ui.previous}</Button>}
        <Button type="submit" disabled={busy || write.busy}>{step === 3 ? t.product.publish : t.ui.next}</Button></div>
      {(message || write.error) && <p role="alert">{message || write.errorText}</p>}
    </form>
  </Card>
}
export function ReportPublish({ seed }: { seed?: EvidenceSeed }) {
  const { address } = useConnection()
  return <><header className="page-heading report-reader-heading">
    <Link className="report-back" href="/app/reports">{t.product.backToReports}</Link>
    <h1>{t.product.publish}</h1><p>{t.product.reportCreatorDetail}</p>
  </header><RiskBanner />
    <Gate requires="agentId"><Publisher key={address + ':' + (seed ? seed.task + ':' + seed.version : '')} seed={seed} /></Gate></>
}
