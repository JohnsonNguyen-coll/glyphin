'use client'
import Link from 'next/link'
import { useState } from 'react'
import { useConnection, useReadContract, useReadContracts } from 'wagmi'
import { bsc } from 'viem/chains'
import { useQueryClient } from '@tanstack/react-query'
import { useCatalog } from '@/lib/data/catalog-hooks'
import { useReviewedWrite } from '@/lib/data/use-reviewed-write'
import { registryActions } from '@/lib/contracts/registry'
import type { PublicTask } from '@/lib/data/catalog-schema'
import { workspacePath } from '@/lib/data/research-task'
import { t, locale } from '@/locales'
import { Badge, Button, Card, DataTable, EmptyState, ErrorState, FilterPill, LoadingState, buttonStyles, type Column } from '@/components/ui/primitives'
import { Drawer, Tooltip } from '@/components/ui/overlays'
import { MetricStat, useToast } from '@/components/ui/feedback'
import { AgentLabel, Gate } from './gate'

const fmt = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
const date = (value?: string) => value ? fmt.format(new Date(value)) : '—'
const qty = (value?: number) => value === undefined ? '—' : new Intl.NumberFormat(locale).format(value)
const percentage = (value?: number) => value === undefined ? '—' : qty(value) + '%'
function forkPath(row: PublicTask) {
  if (!row.source || !row.prompt) return undefined
  const url = new URL(row.source)
  const source = ({ 'https://governance.aave.com': 'aave', 'https://gov.uniswap.org': 'uniswap', 'https://forum.arbitrum.foundation': 'arbitrum' } as Record<string,string>)[url.origin]
  const id = /^\/t\/(?:[^/]+\/)?([1-9]\d{0,11})/.exec(url.pathname)?.[1]
  return source && id ? '/story/' + source + '-' + id + '?' + new URLSearchParams({ assign:'1', prompt:row.prompt }) : undefined
}
const title = (row: PublicTask) => row.title || t.story.taskLabel.replace('{id}', row.id)

function FollowControl({ task }: { task: PublicTask }) {
  const { address } = useConnection()
  const [open, setOpen] = useState(false)
  const [optimistic, setOptimistic] = useState<boolean>()
  const write = useReviewedWrite()
  const toast = useToast()
  const cache = useQueryClient()
  const follow = useReadContract({ address: task.contract, abi: registryActions, functionName: 'follows',
    args: address ? [BigInt(task.id), address] : undefined, chainId: bsc.id, query: { enabled: !!address } })
  const active = optimistic ?? follow.data === true
  if (address?.toLowerCase() === task.owner.toLowerCase()) return null
  return <><Button variant="secondary" onClick={() => setOpen(true)}>{active ? t.product.following : t.product.follow}</Button>
    <Drawer title={active ? t.product.unfollow : t.product.follow} description={title(task)} open={open} onOpenChange={setOpen}>
      <Gate requires="agentId">
        {follow.isPending ? <LoadingState /> : follow.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void follow.refetch()} />
          : <Button disabled={write.busy || !write.available} onClick={() => {
            setOpen(false)
            void write.submit(active ? t.product.unfollow : t.product.follow, { method: 'setFollow', args: [BigInt(task.id), !active] }, () => {
              setOptimistic(!active)
              void follow.refetch()
              void cache.invalidateQueries({ queryKey: ['product', 'tasks'] })
              void cache.invalidateQueries({ queryKey: ['readContracts'] })
              toast({ title: t.product.followed })
              try { localStorage.setItem('glyphin.follow.' + address?.toLowerCase() + '.' + task.contract + '.' + task.id, String(!active)) } catch { /* Chain remains authoritative. */ }
            })
          }}>{active ? t.product.unfollow : t.product.follow}</Button>}
      </Gate>
    </Drawer>{write.error && <p role="alert">{write.errorText}</p>}</>
}

export function TaskExplorer() {
  const query = useCatalog('tasks')
  const { address } = useConnection()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('latest')
  const [tab, setTab] = useState<'all'|'mine'|'following'>('all')
  const [preview, setPreview] = useState<PublicTask>()
  const all = query.data ?? []
  const following = useReadContracts({ allowFailure: false, contracts: address ? all.map(task => ({ abi: registryActions,
    address: task.contract, functionName: 'follows' as const, args: [BigInt(task.id), address] as const, chainId: bsc.id })) : [],
    query: { enabled: !!address && all.length > 0 && tab === 'following' } })
  const categories = [...new Set(all.flatMap(task => task.category ? [task.category] : []))]
  const rows = all.filter((task, index) => {
    const follows = following.data?.[index] === true
    return (!status || task.status === status) && (!category || task.category === category)
      && (tab === 'all' || (tab === 'mine' && task.owner.toLowerCase() === address?.toLowerCase()) || (tab === 'following' && follows))
      && (title(task) + ' ' + (task.hypothesis ?? '')).toLowerCase().includes(search.toLowerCase())
  }).sort((a, b) => sort === 'popular' ? (b.followers ?? -1) - (a.followers ?? -1) : (b.updated ?? '').localeCompare(a.updated ?? ''))
  const columns: Column<PublicTask>[] = [
    { key: 'task', label: t.product.task, render: row => <><Button variant="ghost" onClick={() => setPreview(row)}>{title(row)}</Button>{row.source && <a className="table-source" href={row.source} rel="noreferrer" target="_blank">{row.sourceLabel ?? t.product.readSource}</a>}</>, compare: (a,b) => title(a).localeCompare(title(b)) },
    { key: 'owner', label: t.product.owner, render: row => <Link href={'/analyst/' + row.owner}><AgentLabel name={row.name} /></Link> },
    { key: 'claim', label: t.product.hypothesis, render: row => row.hypothesis ? <Tooltip label={row.hypothesis}><span tabIndex={0} className="task-claim">{row.hypothesis}</span></Tooltip> : '—' },
    { key: 'deadline', label: t.product.deadline, render: row => date(row.deadline), compare: (a,b) => (a.deadline ?? '').localeCompare(b.deadline ?? '') },
    { key: 'status', label: t.product.status, render: row => row.status ? <Badge>{t.product.taskStatus[row.status]}</Badge> : '—' },
    { key: 'followers', label: t.product.followers, render: row => qty(row.followers), compare: (a,b) => (a.followers ?? -1) - (b.followers ?? -1) },
    { key: 'updated', label: t.product.lastUpdate, render: row => date(row.updated) },
    { key: 'accuracy', label: t.product.accuracy, render: row => percentage(row.accuracy) },
    { key: 'follow', label: t.product.follow, render: row => <FollowControl task={row} /> },
  ]
  const ratings = all.flatMap(task => task.accuracy === undefined ? [] : [task.accuracy])
  const totals = [
    all.some(task => task.status) ? all.filter(task => task.status === 'active').length : undefined,
    all.some(task => task.followers !== undefined) ? all.reduce((total, task) => total + (task.followers ?? 0), 0) : undefined,
    ratings.length ? ratings.reduce((sum, rate) => sum + rate, 0) / ratings.length : undefined,
    all.some(task => task.updated) ? all.filter(task => task.updated && Date.parse(task.updated) >= Date.now() - 604800000).length : undefined,
  ]
  return <>
    <header className="page-heading"><h1>{t.product.tasks}</h1></header>
    <div className="home-metrics">{t.product.taskMetrics.map((label, index) => <Card key={label}>{query.isPending ? <LoadingState /> : <MetricStat value={totals[index]} label={label} />}</Card>)}</div>
    <Card className="feature-toolbar">
      <div className="show-controls" role="group" aria-label={t.product.tasks}>
        {(['all','mine','following'] as const).map(item => <FilterPill key={item} pressed={tab === item} onClick={() => setTab(item)}>{t.product[item]}</FilterPill>)}
      </div>
      <div className="show-controls">
        <input type="search" className="text-input" aria-label={t.product.searchTasks} placeholder={t.product.searchTasks} value={search} onChange={e => setSearch(e.target.value)} />
        <select className="text-input" aria-label={t.product.category} value={category} onChange={e => setCategory(e.target.value)}><option value="">{t.product.category}</option>
          {categories.map(item => <option key={item}>{item}</option>)}</select>
        <select className="text-input" aria-label={t.product.sort} value={sort} onChange={e => setSort(e.target.value)}><option value="latest">{t.product.latest}</option><option value="popular">{t.product.popularity}</option></select>
      </div>
      <div className="show-controls" role="group" aria-label={t.product.status}>
        {(['active','resolved','confirmed','refuted'] as const).map(item => <FilterPill key={item} pressed={status === item} onClick={() => setStatus(status === item ? '' : item)}>{t.product.taskStatus[item]}</FilterPill>)}
      </div>
    </Card>
    <Card>{query.isPending || tab === 'following' && !!address && all.length > 0 && following.isPending ? <LoadingState />
      : query.isError || tab === 'following' && following.isError ? <ErrorState detail={t.common.unexpected} onRetry={() => void (query.isError ? query.refetch() : following.refetch())} />
      : rows.length ? <DataTable label={t.product.tasks} rows={rows} columns={columns} rowKey={row => row.id} pageSize={10} />
        : <EmptyState title={t.product.noTasks} detail={t.product.noTasksDetail} />}</Card>
    <Drawer title={t.product.preview} description={preview ? title(preview) : t.product.task} open={!!preview} onOpenChange={open => { if (!open) setPreview(undefined) }}>
      {preview && <div className="feature-toolbar"><p>{preview.latestUpdate ?? t.product.noEvidence}</p><p>{t.product.hypothesis} · {preview.hypothesis ?? '—'}</p><p>{t.product.evidenceCount} · {qty(preview.versions)}</p>
        <Link className={buttonStyles()} href={workspacePath(preview.id, preview.contract)}>{t.story.workspace}</Link>
        {forkPath(preview) && <Link className={buttonStyles({ variant: 'secondary' })} href={forkPath(preview)!}>{t.product.fork}</Link>}
      </div>}
    </Drawer>
  </>
}
