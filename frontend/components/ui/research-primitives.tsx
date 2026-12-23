'use client'

import type { ReactNode } from 'react'
import type { Hex } from 'viem'
import { locale, t } from '@/locales'
import { Badge } from './primitives'
import { Tooltip } from './overlays'
import type { Citation } from '@/lib/data/types'

export type { Citation } from '@/lib/data/types'

const formatDate = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
const formatPercent = new Intl.NumberFormat(locale, { style: 'percent' })

export function CitationChip({ number, citation }: { number: number; citation: Citation }) {
  const label = t.ui.citation.replace('{number}', String(number)).replace('{source}', citation.source)
  if (!/^https?:\/\//i.test(citation.url)) return <span className="badge" aria-label={label}>[{number}]</span>
  const published = citation.publishedAt ? Date.parse(citation.publishedAt) : NaN
  const preview = Number.isFinite(published) ? citation.source + ' · ' + formatDate.format(published) : citation.source
  return <Tooltip label={preview}>
    <a className="badge citation-chip" href={citation.url} target="_blank" rel="noreferrer"
      aria-label={label}>[{number}]</a>
  </Tooltip>
}

export type Anchor = { digest: Hex; transaction: Hex }

export function AnchorBadge({ anchor }: { anchor?: Anchor }) {
  if (!anchor || !/^0x[a-f\d]{64}$/i.test(anchor.digest) || !/^0x[a-f\d]{64}$/i.test(anchor.transaction)) return <Badge>{t.ui.anchorMissing}</Badge>
  const shortDigest = anchor.digest.slice(0, 8) + '…' + anchor.digest.slice(-4)
  return <Tooltip label={t.ui.anchorHelp}>
    <a className="badge anchor-badge" href={`https://explorer.testnet.arc.io/tx/${anchor.transaction}`} target="_blank" rel="noreferrer"
      aria-label={t.ui.anchor + ' · ' + t.common.explorer}>
      {t.ui.anchor}<code title={anchor.digest}>{shortDigest}</code>
    </a>
  </Tooltip>
}

export type Step = { id: string; label: string }

export function Stepper({ label, steps, activeIndex }: { label: string; steps: readonly Step[]; activeIndex: number }) {
  return <ol className="ui-stepper" aria-label={label}>
    {steps.map((step, index) => <li key={step.id} data-step-state={index < activeIndex ? 'complete' : index === activeIndex ? 'current' : 'upcoming'}
      aria-current={index === activeIndex ? 'step' : undefined}>
      <span aria-hidden="true">{index + 1}</span>
      {step.label}{index < activeIndex && <span className="sr-only"> · {t.ui.complete}</span>}
    </li>)}
  </ol>
}

export function ProgressBar({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  const total = Number.isFinite(max) && max > 0 ? max : 100
  const progress = Math.min(total, Math.max(0, Number.isFinite(value) ? value : 0))
  return <div className="ui-progress">
    <div><span>{label}</span><span aria-hidden="true">{formatPercent.format(progress / total)}</span></div>
    <progress aria-label={label} value={progress} max={total} />
  </div>
}

export type TimelineItem = { id: string; title: ReactNode; dateTime?: string; detail?: ReactNode; marker?: ReactNode }

export function Timeline({ label, items }: { label: string; items: readonly TimelineItem[] }) {
  return <ol className="ui-timeline" aria-label={label}>{items.map(item => {
    const date = item.dateTime ? Date.parse(item.dateTime) : NaN
    return <li key={item.id}>
      <span className="ui-timeline-marker" aria-hidden="true">{item.marker}</span>
      <div>{Number.isFinite(date) && <time dateTime={item.dateTime}>{formatDate.format(date)}</time>}
        <div className="ui-timeline-title">{item.title}</div>{item.detail && <div className="ui-timeline-detail">{item.detail}</div>}
      </div>
    </li>
  })}</ol>
}
