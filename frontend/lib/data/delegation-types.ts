import type { Address, Hex } from 'viem'

export interface DelegationChange {
  report: Hex
  delegate: Address
  expiresAt: string
  transaction: Hex
  logIndex: number
  at: string
}

export interface DelegationPage {
  configured: boolean
  changes: DelegationChange[]
  nextBeforeBlock: string | null
}

export function latestDelegations(changes: readonly DelegationChange[]) {
  const records = new Map<string, DelegationChange>()
  for (const change of changes) {
    const key = change.report + ':' + change.delegate.toLowerCase()
    if (!records.has(key)) records.set(key, change)
  }
  return [...records.values()]
}
