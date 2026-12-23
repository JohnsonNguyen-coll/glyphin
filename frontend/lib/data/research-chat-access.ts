import { getAddress, type Address, type Hex } from 'viem'

export const chatAccessDuration = 10 * 60_000

export type ChatAccess = { address: Address; expires: number; signature: Hex }
export type ResearchChatContext = ({ source: string; papers?: boolean } | { topic: string }) & { wallets?: Address[] }

export function chatAccessMessage(origin: string, address: Address, expires: number) {
  return [
    'Glyphin — Research chat',
    'Authorize research chat only. This signature does not send a transaction or authorize payment.',
    'Site: ' + origin,
    'Network: Arc Testnet (5042002)',
    'Wallet: ' + getAddress(address),
    'Expires: ' + new Date(expires).toISOString(),
  ].join('\n')
}

export function chatAccessCurrent(expires: number, now = Date.now()) {
  return expires > now && expires <= now + chatAccessDuration + 30_000
}
