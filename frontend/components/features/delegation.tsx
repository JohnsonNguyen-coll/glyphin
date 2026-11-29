'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAddress } from 'viem'
import { useConnection, usePublicClient } from 'wagmi'
import { bsc } from 'viem/chains'
import { hashSchema, nonzeroWallet } from '@/lib/data/catalog-schema'
import { request } from '@/lib/data/hooks'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { registryActions } from '@/lib/contracts/registry'
import { AddressChip } from '@/components/ui/address-chip'
import { Button, Card, DataTable, EmptyState, ErrorState, LoadingState } from '@/components/ui/primitives'
import { useToast } from '@/components/ui/feedback'
import { Modal } from '@/components/ui/overlays'
import { RiskBanner } from '@/components/risk-banner'
import { locale, t } from '@/locales'
import { Gate } from './gate'

type Entry = { id: `0x${string}`; delegate: `0x${string}`; at: string; action: 'read' | 'revoke' }
const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
function readHistory(key: string): Entry[] {
  try { const entries: unknown = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(entries) ? entries : [] }
  catch { return [] }
}

function SettingsForm() {
  const { address } = useConnection()
  const registry = useResearchTaskRegistry()
  const chain = usePublicClient({ chainId: bsc.id })
  const store = 'glyphin.delegation.' + address?.toLowerCase() + '.' + registry.data?.address
  const write = useReviewedWrite()
  const [report, setReport] = useState('')
  const [delegate, setDelegate] = useState('')
  const [scope, setScope] = useState<'read' | 'create' | 'pay'>('read')
  const [cap, setCap] = useState('')
  const [hours, setHours] = useState<24 | 168 | 720>(24)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const windowHistory = useQuery({ queryKey: ['delegation-history', store, revision], queryFn: () => readHistory(store) })
  const status = useQuery({
    queryKey: ['delegations', store, revision], enabled: !!address && !!chain && !!registry.data?.address,
    refetchInterval: 30_000,
    queryFn: async () => {
      const unique = new Map<string, Entry>()
      for (const entry of readHistory(store)) {
        const key = entry.id + ':' + entry.delegate
        if (!unique.has(key)) unique.set(key, entry)
      }
      return Promise.all([...unique.values()].map(async entry => {
        const expiry = await chain!.readContract({ address: registry.data!.address!, abi: registryActions,
          functionName: 'readDelegations', args: [entry.id, address!, entry.delegate] })
        return { ...entry, expiry: Number(expiry) }
      }))
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const id = hashSchema.safeParse(report.trim())
    const wallet = nonzeroWallet.safeParse(delegate.trim())
    if (!id.success || !wallet.success || getAddress(wallet.data) === address) { setError(t.product.invalid); return }
    const record: Entry = { id: id.data, delegate: getAddress(wallet.data), at: new Date().toISOString(), action: 'read' }
    void write.submit(t.product.newDelegation, { method: 'setReadDelegation', args: [record.id, record.delegate, BigInt(Math.floor(Date.now()/1000) + hours*3600)] }, () => remember(record))
  }

  function remember(entry: Entry) {
    try { localStorage.setItem(store, JSON.stringify([entry, ...readHistory(store)].slice(0, 100))) }
    catch { setError(t.common.unexpected) }
    setRevision(value => value + 1)
  }

  return <>
    <Card className="feature-card"><h2>{t.product.newDelegation}</h2>
      <form className="feature-form" onSubmit={submit}>
        <label>{t.product.scope}<select className="text-input" value={scope} onChange={e => setScope(e.target.value as typeof scope)}>
          {Object.entries(t.product.scopes).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {scope === 'pay' && <label>{t.product.spendCap}<input type="number" min="0" className="text-input" value={cap} onChange={event => setCap(event.target.value)} /></label>}
        {scope !== 'read' && <p role="status">{t.product.scopesUnavailable}</p>}
        <label>{t.product.reportId}<input required className="text-input" value={report} onChange={event => setReport(event.target.value)} /></label>
        <label>{t.product.delegate}<input required className="text-input" value={delegate} onChange={event => setDelegate(event.target.value)} /></label>
        <label>{t.product.expiry}<select className="text-input" value={hours} onChange={event => setHours(Number(event.target.value) as typeof hours)}>
          {Object.entries(t.product.duration).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <p>{t.product.allowed}</p>{registry.data?.address ? <AddressChip address={registry.data.address} /> : <p>{t.product.configuration}</p>}
        <Button type="submit" disabled={scope !== 'read' || !write.available || write.busy}>{t.product.newDelegation}</Button>
        {(error || write.error) && <p role="alert">{error || write.errorText}</p>}
      </form>
    </Card>
    <Card className="feature-card"><h2>{t.product.delegations}</h2>
      {status.isFetching && !status.data ? <LoadingState /> : status.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void status.refetch()} />
        : status.data?.length ? <DataTable label={t.product.delegations} pageSize={6} rows={status.data} rowKey={row => row.id + row.delegate}
          columns={[
            { key:'wallet',label:t.product.delegate,render:row => <AddressChip address={row.delegate} /> },
            { key:'scope',label:t.product.scope,render:() => t.product.scopes.read },
            { key:'cap',label:t.product.spendCap,render:() => '—' },
            { key:'used',label:t.product.used,render:() => '—' },
            { key:'expiry',label:t.product.expiry,render:row => row.expiry ? fmt.format(row.expiry * 1000) : '—' },
            { key:'status',label:t.product.status,render:row => row.expiry === 0 ? t.product.revoked : row.expiry * 1000 <= Date.now() ? t.product.taskStatus.expired : t.product.taskStatus.active },
            { key:'revoke',label:t.product.revoke,render:row => row.expiry > 0 && <Revoke onConfirm={() => {
              void write.submit(t.product.revoke, { method: 'setReadDelegation', args: [row.id, row.delegate, 0n] }, () => remember({ ...row, action:'revoke', at:new Date().toISOString() }))
            }} /> },
          ]} /> : <EmptyState title={t.product.noDelegations} detail={t.product.noRecords} />}
    </Card>
    <Card className="feature-card"><h2>{t.product.activity}</h2>
      {windowHistory.isPending ? <LoadingState /> : windowHistory.data?.length ? <ul className="collection-list">{windowHistory.data.map((entry,index) =>
        <li key={entry.at + index}>{entry.action === 'revoke' ? t.product.revoked : t.product.scopes.read} · <time dateTime={entry.at}>{fmt.format(new Date(entry.at))}</time></li>)}</ul> : <p>{t.product.noRecords}</p>}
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
  const config = useQuery({ queryKey: ['mcp-config'], queryFn: ({ signal }) => request<{ endpoint: string | null }>('/api/delegation-config', signal) })
  const toast = useToast()
  return <><header className="page-heading"><h1>{t.product.delegation}</h1></header><RiskBanner />
    <Card className="feature-card"><h2>{t.product.connectAssistant}</h2><p>{t.product.mcpDescription}</p>
      {config.isPending ? <LoadingState /> : config.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void config.refetch()} /> : config.data.endpoint
        ? <><code>{config.data.endpoint}</code><Button variant="secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(config.data.endpoint!); toast({ title: t.product.endpointCopied }) } catch { toast({ title: t.common.copyFailed }) }
        }}>{t.product.copyEndpoint}</Button></> : <p>{t.product.endpointMissing}</p>}
      <p>{t.product.delegationSafety}</p></Card>
    <Gate requires="agentId"><SettingsForm /></Gate></>
}
