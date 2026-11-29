'use client'

import { useState } from 'react'
import { AddressChip } from '@/components/ui/address-chip'
import { AgentIdPill } from '@/components/shell'
import { Badge, Button, Card, DataTable, EmptyState, ErrorState, FilterPill, LoadingState, Skeleton, StatusDot } from '@/components/ui/primitives'
import { AnchorBadge, CitationChip, ProgressBar, Stepper, Timeline } from '@/components/ui/research-primitives'
import { MetricStat, useToast } from '@/components/ui/feedback'
import { Drawer, Modal, Tabs, Tooltip } from '@/components/ui/overlays'
import { RiskBanner } from '@/components/risk-banner'
import { useTransactionConfirmation } from '@/components/transactions'
import { storyColumns } from '@/components/feed-view'
import { useFeed } from '@/lib/data/hooks'
import { swatches, transactionPreview } from '@/lib/data/design-preview'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { t } from '@/locales'

const steps = Object.entries(t.system.steps).map(([id, label]) => ({ id, label }))
const spacing = [4, 8, 12, 16, 24, 32, 48]
const typeSizes = [12, 14, 16, 20, 24, 32, 48]

export default function DesignSystem() {
  const [pressed, setPressed] = useState(false)
  const [retry, setRetry] = useState(false)
  const [step, setStep] = useState(0)
  const toast = useToast()
  const confirm = useTransactionConfirmation()
  const feed = useFeed()
  return <>
    <header className="page-heading"><h1>{t.system.title}</h1><p>{t.system.subtitle}</p></header>
    <div className="system-layout">
      <Card className="system-wide"><h2>{t.system.tokens}</h2><ul className="swatches">
        {swatches.map(({ variable, label }) => <li key={variable}><span style={{ background: `var(--${variable})` }} /><small>{label}</small></li>)}
      </ul><div className="mt-5"><h3>{t.system.spacing}</h3><ul className="token-scale">
        {spacing.map(size => <li key={size}><span aria-hidden="true" className="space-token" style={{ width: `var(--space-${size})` }} />{t.system.pixels.replace('{size}', String(size))}</li>)}
      </ul></div></Card>
      <Card><h2>{t.system.components}</h2><div className="show-controls">
        <Button>{t.system.primary}</Button><Button variant="secondary">{t.system.secondary}</Button><Button variant="ghost">{t.system.ghost}</Button>
        <Button variant="danger">{t.system.danger}</Button><FilterPill pressed={pressed} onClick={() => setPressed(!pressed)}>{t.system.filter}</FilterPill>
      </div><div className="mt-4"><Tabs label={t.system.examples} items={[
        { id: 'overview', label: t.system.overview, content: <p>{t.system.overviewText}</p> },
        { id: 'activity', label: t.system.activity, content: <p>{t.system.activityText}</p> },
      ]} /></div></Card>
      <Card><h2>{t.system.typography}</h2><ul className="token-scale" aria-label={t.system.textSizes}>
        {typeSizes.map(size => <li key={size}><span aria-hidden="true" className="type-token" style={{ fontSize: `var(--type-${size})` }}>{t.system.typeSample}</span>{t.system.pixels.replace('{size}', String(size))}</li>)}
      </ul>{feed.data ? <MetricStat value={feed.data.stories.length} label={t.system.count} delta={t.feed.live} />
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
      <Card><h2>{t.system.workflow}</h2><Stepper label={t.system.workflow} steps={steps} activeIndex={step} />
        <ProgressBar label={t.system.progress} value={step} max={steps.length} />
        <Button className="mt-4" variant="secondary" onClick={() => setStep(step >= steps.length ? 0 : step + 1)}>
          {step >= steps.length ? t.system.restart : t.system.advance}
        </Button></Card>
      <Card><h2>{t.system.evidence}</h2><div className="show-controls"><AnchorBadge />
        {feed.data?.stories.slice(0, 3).map((story, index) => <CitationChip key={story.url} number={index + 1} citation={story} />)}</div>
        {feed.isPending ? <LoadingState /> : feed.isError ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} />
          : feed.data.stories.length ? <Timeline label={t.system.evidenceTimeline} items={feed.data.stories.slice(0, 3).map(story => ({
            id: story.url, dateTime: story.publishedAt, detail: story.source,
            title: <a className="story-link" href={story.url} target="_blank" rel="noreferrer">{story.title}</a>,
          }))} /> : <EmptyState title={t.system.empty} detail={t.system.emptyText} />}</Card>
      <Card className="system-wide"><h2>{t.system.table}</h2>
        {feed.isPending ? <LoadingState /> : feed.isError ? <ErrorState detail={t.feed.failed} onRetry={() => void feed.refetch()} />
          : feed.data.stories.length ? <DataTable label={t.system.liveTable} rows={feed.data.stories} columns={storyColumns} rowKey={story => story.url} pageSize={6} />
            : <EmptyState title={t.system.empty} detail={t.system.emptyText} />}</Card>
      <div className="system-wide"><RiskBanner /></div>
    </div>
  </>
}
