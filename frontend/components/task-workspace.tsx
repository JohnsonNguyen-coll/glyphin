'use client'

import Link from 'next/link'
import { isAddress, getAddress, zeroAddress } from 'viem'
import { bsc } from 'viem/chains'
import { useReadContract } from 'wagmi'
import { useSavedBriefs } from '@/lib/data/briefs'
import { useResearchTaskRegistry } from '@/lib/data/task-hooks'
import { taskAbi, taskCommitment } from '@/lib/data/research-task'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { locale, t } from '@/lib/i18n'
import { AddressChip } from '@/components/ui/address-chip'
import { Badge, Card, EmptyState, ErrorState, LoadingState, buttonStyles } from '@/components/ui/primitives'

export function TaskWorkspace({ id, requestedContract }: { id: string; requestedContract?: string }) {
  const registry = useResearchTaskRegistry()
  const briefs = useSavedBriefs()
  const selected = requestedContract && isAddress(requestedContract) ? getAddress(requestedContract) : registry.data?.address
  const local = briefs.data?.find(entry => entry.task?.id === id && entry.task?.contract === selected)?.task
  const address = selected && (selected === registry.data?.address || selected === local?.contract) ? selected : undefined
  const identity = useReadContract({ abi: taskAbi, address, functionName: 'agentID', chainId: bsc.id, query: { enabled: !!address } })
  const task = useReadContract({ abi: taskAbi, address, functionName: 'tasks', args: [BigInt(id)], chainId: bsc.id,
    query: { enabled: identity.data === AGENT_ID_REGISTRY } })
  const back = <Link href="/research" className={buttonStyles({ variant: 'secondary' })}>{t.nav.research}</Link>

  if (registry.isPending || briefs.isPending || (!!address && identity.isPending)
    || (identity.data === AGENT_ID_REGISTRY && task.isPending)) return <Card><LoadingState /></Card>
  if (registry.isError || identity.isError || task.isError) return <Card><ErrorState detail={t.story.workspaceReadFailed}
    onRetry={() => { void registry.refetch(); if (address) void identity.refetch(); if (identity.data === AGENT_ID_REGISTRY) void task.refetch() }} /></Card>
  if (!task.data || task.data[0] === zeroAddress) return <Card><EmptyState title={t.story.workspaceMissing} detail={t.story.workspaceReadFailed} action={back} /></Card>

  const [owner, , digest, isPublic] = task.data
  const brief = local && taskCommitment(local.brief, local.salt) === digest ? local.brief : undefined
  return <section className="task-workspace">
    <header className="page-heading"><p className="eyebrow">{t.story.taskLabel.replace('{id}', id)}</p>
      <h1>{brief?.question ?? t.story.workspace}</h1>
    </header>
    <Card>
      <div className="task-owner"><AddressChip address={owner} /><Badge>{isPublic ? t.story.public : t.story.private}</Badge></div>
      {brief ? <dl className="tx-details">
        <div><dt>{t.story.duration}</dt><dd>{t.story.days.replace('{days}', String(brief.duration))}</dd></div>
        <div><dt>{t.story.sources}</dt><dd>{brief.sources.map(source => t.story.sourceLabels[source]).join(', ')}</dd></div>
        {brief.hypothesis && <div><dt>{t.story.hypothesis}</dt><dd>{brief.hypothesis}</dd></div>}
        {brief.deadline && <div><dt>{t.story.deadline}</dt><dd><time dateTime={brief.deadline}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(brief.deadline))}</time></dd></div>}
      </dl> : <p>{t.story.localOnly}</p>}
      <div className="hero-actions">{back}
        {brief && <a className={buttonStyles({ variant: 'secondary' })} href={brief.source} target="_blank" rel="noreferrer">{t.story.original}</a>}
        {local && <a className={buttonStyles({ variant: 'secondary' })} href={`https://bscscan.com/tx/${local.hash}`} target="_blank" rel="noreferrer">{t.common.explorer}</a>}
      </div>
    </Card>
  </section>
}
