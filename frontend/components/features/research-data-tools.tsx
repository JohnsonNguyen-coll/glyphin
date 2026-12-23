'use client'

import { useId, useState, type FormEvent } from 'react'
import { Button, Card } from '@/components/ui/primitives'
import { marketSymbol, observationMarkdown, researchObservation, type ResearchObservation } from '@/lib/data/research-observations'
import { walletSchema } from '@/lib/data/catalog-schema'
import { useToast } from '@/components/ui/feedback'
import { RiskBanner } from '@/components/risk-banner'
import { t, locale } from '@/locales'
import { observations } from '@/locales/observations'

const clock = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

export function ResearchDataTools({ onAttach }: { onAttach?: (result: ResearchObservation) => boolean }) {
  const [kind, setKind] = useState<ResearchObservation['kind']>('spot')
  const [result, setResult] = useState<ResearchObservation>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useId()
  const toast = useToast()

  async function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setResult(undefined)
    const input = String(new FormData(event.currentTarget).get('target') ?? '').trim()
    const parsed = kind === 'spot' ? marketSymbol.safeParse(input) : walletSchema.safeParse(input)
    if (!parsed.success) { setError(kind === 'spot' ? observations.invalidSpot : observations.invalidWallet); return }
    setBusy(true)
    try {
      const response = await fetch('/api/research-observation?' + new URLSearchParams({ kind, value: parsed.data }))
      if (response.status === 404) { setError(observations.unknown); return }
      if (!response.ok) throw new Error('Observation unavailable')
      setResult(researchObservation.parse(await response.json()))
    } catch { setError(observations.unavailable) }
    finally { setBusy(false) }
  }

  const metrics = result?.kind === 'spot' ? [
    [observations.metrics.price, result.lastPrice], [observations.metrics.change, result.priceChangePercent + '%'],
    [observations.metrics.high, result.highPrice], [observations.metrics.low, result.lowPrice],
    [observations.metrics.volume, result.quoteVolume], [observations.metrics.window, clock.format(new Date(result.closeTime)) + ' UTC'],
  ] : result ? [
    [observations.metrics.balance, result.balance + ' USDC'], [observations.metrics.nonce, result.nonce], [observations.metrics.block, result.block],
  ] : []
  return <Card className="feature-card research-data-tools">
    <div><h2>{observations.title}</h2><p>{observations.description}</p></div>
    {!onAttach && <RiskBanner />}
    <form className="feature-form" onSubmit={event => void check(event)}>
      <div className="show-controls" role="group" aria-label={observations.title}>
        {(['spot', 'wallet'] as const).map(mode => <Button key={mode} variant={kind === mode ? 'primary' : 'secondary'}
          aria-pressed={kind === mode} disabled={busy} onClick={() => {
            if (mode !== kind) { setKind(mode); setResult(undefined); setError('') }
          }}>{observations[mode]}</Button>)}
      </div>
      <label htmlFor={field}>{kind === 'spot' ? observations.symbol : observations.address}
        <input key={kind} id={field} name="target" className="text-input" autoComplete="off" spellCheck={false} required maxLength={kind === 'spot' ? 24 : 42}
          disabled={busy}
          placeholder={kind === 'spot' ? observations.symbolPlaceholder : observations.addressPlaceholder} />
      </label>
      <Button type="submit" disabled={busy}>{busy ? observations.checking : observations.check}</Button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <section className="feature-card" aria-live="polite">
      <h3>{result.kind === 'spot' ? result.symbol : result.address}</h3>
      <dl className="tx-details">{metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {result.kind === 'wallet' && <p>{observations.nonceHelp}</p>}
      <div className="show-controls">
        <a className="story-link" href={result.source} rel="noreferrer" target="_blank">{observations.source}</a>
        {onAttach ? <Button variant="secondary" onClick={() => toast({ title: onAttach(result) ? observations.attached : observations.limit })}>{observations.attach}</Button>
          : <Button variant="secondary" onClick={async () => {
            try { await navigator.clipboard.writeText(observationMarkdown(result)); toast({ title: t.product.messageCopied }) }
            catch { toast({ title: t.common.copyFailed }) }
          }}>{observations.copy}</Button>}
      </div>
    </section>}
  </Card>
}
