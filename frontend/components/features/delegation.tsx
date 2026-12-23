'use client'
import { useId, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAddress } from 'viem'
import { useConnection } from 'wagmi'
import { hashSchema, nonzeroWallet } from '@/lib/data/catalog-schema'
import { request } from '@/lib/data/hooks'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { useDelegations } from '@/lib/data/delegation-hooks'
import { latestDelegations } from '@/lib/data/delegation-types'
import { AddressChip } from '@/components/ui/address-chip'
import { Button, Card, DataTable, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/feedback'
import { Modal } from '@/components/ui/overlays'
import { Dropdown } from '@/components/ui/dropdown'
import { RiskBanner } from '@/components/risk-banner'
import { locale, t } from '@/locales'
import { Gate } from './gate'

const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
function statusOf(expiry: string) {
  const seconds = BigInt(expiry)
  return seconds === 0n ? t.product.revoked : seconds <= BigInt(Math.floor(Date.now() / 1000)) ? t.product.taskStatus.expired : t.product.taskStatus.active
}
function expiryLabel(expiry: string) {
  const seconds = BigInt(expiry)
  return seconds > 0n && seconds <= 8_640_000_000_000n ? fmt.format(Number(seconds) * 1000) : '—'
}

function SettingsForm() {
  const formId = useId()
  const { address } = useConnection()
  const registry = useResearchTaskRegistry()
  const history = useDelegations(address)
  const toast = useToast()
  const write = useReviewedWrite()
  const [report, setReport] = useState('')
  const [delegate, setDelegate] = useState('')
  const [scope, setScope] = useState<'read' | 'create' | 'pay'>('read')
  const [cap, setCap] = useState('')
  const [hours, setHours] = useState<24 | 168 | 720>(24)
  const [error, setError] = useState('')
  const changes = history.data?.pages.flatMap(page => page.changes) ?? []
  const rows = latestDelegations(changes)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const id = hashSchema.safeParse(report.trim())
    const wallet = nonzeroWallet.safeParse(delegate.trim())
    if (!id.success || !wallet.success || getAddress(wallet.data) === address) { setError(t.product.invalid); return }
    void write.submit(t.product.newDelegation, { method: 'setReadDelegation', args: [id.data, getAddress(wallet.data), BigInt(Math.floor(Date.now()/1000) + hours*3600)] },
      () => refreshHistory(t.product.delegationRecorded))
  }

  function refreshHistory(title: string) {
    toast({ title })
    void history.refetch()
  }

  return <>
    <Card className="feature-card"><h2>{t.product.newDelegation}</h2>
      <form className="feature-form" onSubmit={submit}>
        <div><label htmlFor={formId + '-scope'}>{t.product.scope}</label>
          <Dropdown id={formId + '-scope'} value={scope} onChange={setScope}
            options={(['read', 'create', 'pay'] as const).map(value => ({ value, label: t.product.scopes[value] }))} />
        </div>
        {scope === 'pay' && <label>{t.product.spendCap}<input type="number" min="0" className="text-input" value={cap} onChange={event => setCap(event.target.value)} /></label>}
        {scope !== 'read' && <p role="status">{t.product.scopesUnavailable}</p>}
        <label>{t.product.reportId}<input required className="text-input" value={report} onChange={event => setReport(event.target.value)} /></label>
        <label>{t.product.delegate}<input required className="text-input" value={delegate} onChange={event => setDelegate(event.target.value)} /></label>
        <div><label htmlFor={formId + '-expiry'}>{t.product.expiry}</label>
          <Dropdown id={formId + '-expiry'} value={String(hours)} onChange={value => setHours(Number(value) as typeof hours)}
            options={Object.entries(t.product.duration).map(([value, label]) => ({ value, label }))} />
        </div>
        <p>{t.product.allowed}</p>{registry.data?.address ? <AddressChip address={registry.data.address} /> : <p>{t.product.configuration}</p>}
        <Button type="submit" disabled={scope !== 'read' || !write.available || write.busy}>{t.product.newDelegation}</Button>
        {(error || write.error) && <p role="alert">{error || write.errorText}</p>}
      </form>
    </Card>
    <Card className="feature-card"><h2>{t.product.delegations}</h2>
      {history.isPending ? <LoadingState /> : history.isError && !history.data ? <ErrorState detail={t.common.unexpected} onRetry={() => void history.refetch()} />
        : rows.length ? <DataTable label={t.product.delegations} pageSize={6} rows={rows} rowKey={row => row.report + row.delegate}
          columns={[
            { key:'report',label:t.product.reportId,render:row => <a className="story-link" title={row.report} href={'/app/reports/' + row.report}>{row.report.slice(0, 10)}…{row.report.slice(-6)}</a> },
            { key:'wallet',label:t.product.delegate,render:row => <AddressChip address={row.delegate} /> },
            { key:'scope',label:t.product.scope,render:() => t.product.scopes.read },
            { key:'cap',label:t.product.spendCap,render:() => '—' },
            { key:'used',label:t.product.used,render:() => '—' },
            { key:'expiry',label:t.product.expiry,render:row => expiryLabel(row.expiresAt) },
            { key:'status',label:t.product.status,render:row => statusOf(row.expiresAt) },
            { key:'revoke',label:t.product.revoke,render:row => row.expiresAt !== '0' && <Revoke onConfirm={() => {
              void write.submit(t.product.revoke, { method: 'setReadDelegation', args: [row.report, row.delegate, 0n] }, () => refreshHistory(t.product.revoked))
            }} /> },
          ]} /> : <EmptyState title={t.product.noDelegations} detail={history.data?.pages[0]?.configured ? t.product.delegationHistoryEmpty : t.product.configuration} />}
      {history.hasNextPage && <Button variant="secondary" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
        {history.isFetchingNextPage ? t.common.loading : history.isFetchNextPageError ? t.common.retry : t.product.olderDelegations}</Button>}
    </Card>
    <Card className="feature-card"><h2>{t.product.delegationHistory}</h2>
      {history.isPending ? <LoadingState /> : changes.length ? <ul className="collection-list">{changes.map(entry =>
        <li key={entry.transaction + ':' + entry.logIndex}>{entry.expiresAt === '0' ? t.product.revoked : t.product.delegationRecorded} · <time dateTime={entry.at}>{fmt.format(new Date(entry.at))}</time> · <a className="story-link" href={'https://explorer.testnet.arc.io/tx/' + entry.transaction} target="_blank" rel="noreferrer">{t.common.explorer}</a></li>)}</ul> : <p>{t.product.noRecords}</p>}
    </Card>
  </>
}

function Revoke({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false)
  return <Modal open={open} onOpenChange={setOpen} title={t.product.revoke} description={t.product.confirmRevocation}
    trigger={<Button variant="danger" onClick={() => setOpen(true)}>{t.product.revoke}</Button>}>
    <Button variant="danger" onClick={() => { setOpen(false); onConfirm() }}>{t.product.revoke}</Button>
  </Modal>
}

export function DelegationSettings() {
  const config = useQuery({ queryKey: ['mcp-config'], queryFn: ({ signal }) => request<{ endpoint: string | null; local: boolean }>('/api/delegation-config', signal) })
  const toast = useToast()
  return <><header className="page-heading"><h1>{t.product.delegation}</h1></header><RiskBanner />
    <Card className="feature-card"><h2>{t.product.connectAssistant}</h2><p>{t.product.mcpDescription}</p>
      {config.isPending ? <LoadingState /> : config.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void config.refetch()} /> : config.data.endpoint
        ? <><code>{config.data.endpoint}</code>{config.data.local && <p>{t.product.localMcp}</p>}<Button variant="secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(config.data.endpoint!); toast({ title: t.product.endpointCopied }) } catch { toast({ title: t.common.copyFailed }) }
        }}>{t.product.copyEndpoint}</Button></> : <p>{t.product.endpointMissing}</p>}
      <p>{t.product.delegationSafety}</p></Card>
    <Gate requires="agentId"><SettingsForm /></Gate></>
}
