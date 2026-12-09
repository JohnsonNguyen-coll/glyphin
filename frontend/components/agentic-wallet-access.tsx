'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getAddress, isAddress, type Address } from 'viem'
import { agenticAccessSchema, agenticSigningRequest, parseAgenticSignature, type AgenticAccess, type AgenticChallenge } from '@/lib/data/agentic-access'
import { agenticWallet as copy } from '@/locales/agentic-wallet'
import { Button } from '@/components/ui/primitives'
import { t } from '@/locales'

export function CopyableRequest({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return <div className="wallet-list">
    <label>{label}<textarea className="text-input" rows={4} readOnly value={value} /></label>
    <Button variant="secondary" onClick={() => {
      void navigator.clipboard.writeText(value).then(() => setCopied(true)).catch(() => setCopied(false))
    }}>{copied ? t.product.messageCopied : t.product.copyMessage}</Button>
  </div>
}

export function AgenticWalletAccess({ initialAddress, onVerified }: {
  initialAddress?: Address
  onVerified: (access: AgenticAccess) => Promise<void>
}) {
  const [address, setAddress] = useState<string>(initialAddress ?? '')
  const [prepared, setPrepared] = useState<{ challenge: AgenticChallenge; origin: string }>()
  const [busy, setBusy] = useState(false)
  const [signature, setSignature] = useState('')
  const [recovery, setRecovery] = useState('')
  const [error, setError] = useState('')
  const pending = useRef<AbortController | undefined>(undefined)

  useEffect(() => () => pending.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    setError('')
    if (!isAddress(address.trim())) { setError(t.story.addressError); return }
    const verifiedInput = prepared ? agenticAccessSchema.safeParse({
      ...prepared.challenge, signature: parseAgenticSignature(signature, recovery),
    }) : undefined
    if (verifiedInput && !verifiedInput.success) { setError(copy.invalidSignature); return }
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      const response = await fetch('/api/agentic-wallet', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify(verifiedInput?.success
          ? { action: 'verify', access: verifiedInput.data }
          : { action: 'prepare', address: getAddress(address.trim()) }) })
      if (response.status === 403) {
        setError(prepared ? copy.rejected : copy.ineligible)
        return
      }
      if (!response.ok) throw new Error('Wallet API unavailable')
      controller.signal.throwIfAborted()
      if (verifiedInput?.success) await onVerified(verifiedInput.data)
      else setPrepared(await response.json())
    } catch { if (!controller.signal.aborted) setError(copy.unavailable) }
    finally { pending.current = undefined; if (!controller.signal.aborted) setBusy(false) }
  }

  return <form className="feature-form" onSubmit={event => void submit(event)}>
    {prepared ? <>
      <p>{copy.sign}</p>
      <CopyableRequest label={copy.request} value={copy.signPrompt + agenticSigningRequest(prepared.origin, prepared.challenge)} />
      <label>{copy.signature}<textarea className="text-input" required rows={3} value={signature} onChange={event => {
        setSignature(event.target.value)
        setError('')
      }} spellCheck={false} autoComplete="off" maxLength={6000} disabled={busy} /></label>
      {/^(?:0x)?[a-f0-9]{128}$/i.test(signature.trim()) &&
        <label>{copy.recovery}<input className="text-input" required value={recovery} onChange={event => {
          setRecovery(event.target.value)
          setError('')
        }} spellCheck={false} autoComplete="off" maxLength={4} placeholder="00 / 01" disabled={busy} /></label>}
    </> : <>
      <p>{copy.help} <a href="https://web3.binance.com/en/dev-docs/products/agentic-wallet/install" className="story-link"
        target="_blank" rel="noreferrer">{copy.guide}</a></p>
      <label>{copy.address}<input className="text-input" required value={address} onChange={event => setAddress(event.target.value)}
        spellCheck={false} autoComplete="off" maxLength={42} placeholder="0x…" disabled={busy} readOnly={!!initialAddress} /></label>
    </>}
    {error && <p role="alert">{error}</p>}
    <div className="show-controls">
      {prepared && <Button variant="secondary" disabled={busy} onClick={() => {
        setPrepared(undefined); setSignature(''); setRecovery(''); setError('')
      }}>{initialAddress ? copy.newRequest : copy.changeAddress}</Button>}
      <Button type="submit" disabled={busy}>{prepared ? busy ? copy.verifying : copy.verify : busy ? copy.preparing : copy.prepare}</Button>
    </div>
  </form>
}
