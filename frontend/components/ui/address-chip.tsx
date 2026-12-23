'use client'

import type { Address } from 'viem'
import { t } from '@/locales'
import { useToast } from './feedback'
import { Tooltip } from './overlays'

export function AddressChip({ address }: { address: Address }) {
  const toast = useToast()
  async function copy() {
    try { await navigator.clipboard.writeText(address); toast({ title: t.common.copied }) }
    catch { toast({ title: t.common.copyFailed }) }
  }
  return <span className="address-chip">
    <Tooltip label={t.common.explorer}><a href={`https://explorer.testnet.arc.io/address/${address}`} target="_blank" rel="noreferrer"
      aria-label={t.common.explorer + ' ' + address}>{address.slice(0, 8)}…{address.slice(-6)}</a></Tooltip>
    <button type="button" aria-label={t.common.copy} onClick={() => void copy()}>{t.common.copy}</button>
  </span>
}
