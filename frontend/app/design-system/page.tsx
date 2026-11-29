'use client'

import { useState } from 'react'
import { AddressChip } from '@/components/ui/address-chip'
import { AgentIdPill } from '@/components/shell'
import { Badge, Button, Card, Chip, DataTable, EmptyState, ErrorState, LoadingState, Skeleton, StatusDot } from '@/components/ui/primitives'
import { MetricStat, useToast } from '@/components/ui/feedback'
import { Drawer, Modal, Tabs, Tooltip } from '@/components/ui/overlays'
import { RiskBanner } from '@/components/risk-banner'
import { useTransactionConfirmation } from '@/components/transactions'
import { storyColumns } from '@/components/feed-view'
import { useFeed } from '@/lib/data/hooks'
import { swatches, transactionPreview } from '@/lib/data/design-preview'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { t } from '@/lib/i18n'

export default function DesignSystem() {
  const [pressed, setPressed] = useState(false)
  const [retry, setRetry] = useState(false)
  const toast = useToast()
  const confirm = useTransactionConfirmation()
  const feed = useFeed()
  return <>
    <header className="page-heading"><h1>{t.system.title}</h1><p>{t.system.subtitle}</p></header>
    <div className="system-layout">
      <Card className="system-wide"><h2>{t.system.tokens}</h2><ul className="swatches">
        {swatches.map(({ variable, label }) => <li key={variable}><span style={{ background: `var(--${variable})` }} /><small>{label}</small></li>)}
      </ul></Card>
      <Card><h2>{t.system.components}</h2><div className="show-controls">
        <Button>{t.system.primary}</Button><Button variant="secondary">{t.system.secondary}</Button><Button variant="ghost">{t.system.ghost}</Button>
        <Chip pressed={pressed} onClick={() => setPressed(!pressed)}>{t.system.filter}</Chip>
      </div><div className="mt-4"><Tabs label={t.system.examples} items={[
        { id: 'overview', label: t.system.overview, content: <p>{t.system.overviewText}</p> },
        { id: 'activity', label: t.system.activity, content: <p>{t.system.activityText}</p> },
      ]} /></div></Card>
      <Card><h2>{t.system.typography}</h2>{feed.data ? <MetricStat value={feed.data.stories.length} label={t.system.count} delta={t.feed.live} />
        : feed.isError ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} /> : <LoadingState />}</Card>
      <Card><h2>{t.system.feedback}</h2><div className="show-controls">
        <Badge>{t.system.neutral}</Badge><StatusDot tone="positive" label={t.common.positive} /><StatusDot tone="caution" label={t.common.caution} /><StatusDot tone="negative" label={t.common.negative} />
      </div><div className="mt-4"><Skeleton className="h-8 w-2/3" /></div>
        {retry ? <EmptyState title={t.system.empty} detail={t.system.emptyText} /> : <ErrorState title={t.system.error} detail={t.system.errorText} onRetry={() => setRetry(true)} />}
        <Button variant="secondary" onClick={() => toast({ title: t.system.toastTitle, detail: t.system.toastCopy })}>{t.system.toast}</Button></Card>
      <Card><h2>{t.system.overlays}</h2><div className="show-controls">
        <Tooltip label={t.system.tooltipText}><Button variant="secondary">{t.system.tooltip}</Button></Tooltip>
        <Modal title={t.system.overlayTitle} description={t.system.overlayText} trigger={<Button variant="secondary">{t.system.modal}</Button>}>{t.system.overviewText}</Modal>
        <Drawer title={t.system.overlayTitle} description={t.system.overlayText} trigger={<Button variant="secondary">{t.system.drawer}</Button>}>{t.system.activityText}</Drawer>
        <Button onClick={() => confirm(transactionPreview, async () => toast({ title: t.tx.preview }))}>{t.system.confirm}</Button>
      </div></Card>
      <Card className="system-wide"><h2>{t.system.identity}</h2><p>{t.system.address}</p>
        <div className="show-controls mt-3"><AddressChip address={AGENT_ID_REGISTRY} /><AgentIdPill /><AgentIdPill identity={{ status: 'held' }} /></div></Card>
      <Card className="system-wide"><h2>{t.system.table}</h2>
        {feed.isPending ? <LoadingState /> : feed.isError ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} />
          : feed.data.stories.length ? <DataTable label={t.system.liveTable} rows={feed.data.stories.slice(0, 8)} columns={storyColumns} rowKey={story => story.url} />
            : <EmptyState title={t.system.empty} detail={t.system.emptyText} />}</Card>
      <div className="system-wide"><RiskBanner /></div>
    </div>
  </>
}
