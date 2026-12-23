import { createPublicClient, formatEther, http, getAddress, isAddress, type Address } from 'viem'
import { arcTestnet, arbitrum, avalanche, base, bsc, mainnet, optimism, polygon } from 'viem/chains'
import { z } from 'zod'
import type { AgentEvidence, AgentSource } from './agent-source'

const chains = [
  [arcTestnet, /\barc(?: testnet)?\b/i],
  [bsc, /\b(?:bnb(?: smart)? chain|bsc|bnb)\b/i],
  [mainnet, /\b(?:ethereum|eth mainnet)\b/i],
  [arbitrum, /\barbitrum(?: one)?\b/i],
  [base, /\b(?:on base|base chain|base mainnet|base network|trên base)\b/i],
  [polygon, /\bpolygon\b/i],
  [optimism, /\b(?:optimism|op mainnet)\b/i],
  [avalanche, /\b(?:avalanche|avax)\b/i],
] as const
const addressPattern = /\b0x[0-9a-f]{40}\b/gi
const txSchema = z.object({
  hash: z.string().regex(/^0x[0-9a-f]{64}$/i),
  from: z.string(),
  to: z.string(),
  isError: z.enum(['0', '1']),
  value: z.string().regex(/^\d+$/),
  timeStamp: z.string().regex(/^\d{1,10}$/),
  functionName: z.string().optional(),
})
const responseSchema = z.object({ status: z.string(), message: z.string(), result: z.union([z.array(txSchema), z.string()]) })
const pageSize = 25

export function requestedWallets(question: string, configured: readonly Address[] = []) {
  const mentioned = (question.match(addressPattern) ?? []).filter(value => isAddress(value, { strict: false }))
  return [...new Set([...mentioned, ...configured].map(value => getAddress(value.toLowerCase())))]
}

export async function researchWallets(question: string, wallets: Address[], signal: AbortSignal): Promise<AgentEvidence> {
  const matches = chains.filter(([, pattern]) => pattern.test(question))
  if (matches.length > 1) return { sources: [], findings: ['Multiple wallet networks were requested. Ask which single network to inspect first.'] }
  const chain = matches[0]?.[0] ?? arcTestnet
  const key = process.env.GLYPHIN_ETHERSCAN_API_KEY?.trim()
  const results = await Promise.all(wallets.slice(0, 2).map(async (wallet): Promise<AgentEvidence> => {
    const profile: AgentSource = { title: wallet, source: chain.name,
      url: chain.blockExplorers.default.url + '/address/' + wallet, text: 'Public address on ' + chain.name + '.' }
    if (chain.id === arcTestnet.id) {
      try {
        signal.throwIfAborted()
        const client = createPublicClient({ chain: arcTestnet, transport: http(process.env.GLYPHIN_ARC_RPC, { timeout: 5000, retryCount: 0 }) })
        if (await client.getChainId() !== arcTestnet.id) throw new Error('Wrong network')
        const blockNumber = await client.getBlockNumber()
        const [balance, nonce] = await Promise.all([
          client.getBalance({ address: wallet, blockNumber }),
          client.getTransactionCount({ address: wallet, blockNumber }),
        ])
        profile.text += ` Block ${blockNumber}: ${formatEther(balance)} USDC native balance, account nonce ${nonce}.`
        return { sources: [profile], findings: ['The Arc RPC snapshot includes balance and nonce. No transaction history was checked.'] }
      } catch {
        return { sources: [profile], findings: ['Arc Testnet wallet data is currently unavailable.'] }
      }
    }
    if (!key) return { sources: [profile], findings: ['Wallet history lookup is not configured for this deployment. No transaction history was checked.'] }
    try {
      const url = new URL('https://api.etherscan.io/v2/api')
      url.search = new URLSearchParams({ chainid: String(chain.id), module: 'account', action: 'txlist', address: wallet,
        startblock: '0', endblock: '9999999999', page: '1', offset: String(pageSize), sort: 'desc', apikey: key }).toString()
      const response = await fetch(url, { signal, cache: 'no-store', redirect: 'error' })
      if (!response.ok) throw new Error('Wallet history unavailable')
      const data = responseSchema.parse(await response.json())
      if (!Array.isArray(data.result) || (data.status !== '1' && !(data.message === 'No transactions found' && data.result.length === 0))) {
        throw new Error('Wallet history unavailable')
      }
      const isWallet = (address: string) => address.toLowerCase() === wallet.toLowerCase()
      const txs = data.result.slice(0, pageSize).filter(tx => isWallet(tx.from) || isWallet(tx.to))
      const successful = txs.filter(tx => tx.isError === '0')
      const sent = successful.filter(tx => isWallet(tx.from) && !isWallet(tx.to))
      const received = successful.filter(tx => isWallet(tx.to) && !isWallet(tx.from))
      const total = (items: typeof txs) => formatEther(items.reduce((sum, tx) => sum + BigInt(tx.value), 0n))
      const date = (seconds: string) => new Date(Number(seconds) * 1000).toISOString()
      profile.text += ' Indexer sample of ' + txs.length + ' most recent external transactions'
        + (txs.length ? ' from ' + date(txs.at(-1)!.timeStamp) + ' to ' + date(txs[0].timeStamp) : '')
        + '. Successful outbound: ' + sent.length + ', value ' + total(sent) + ' ' + chain.nativeCurrency.symbol
        + '. Successful inbound: ' + received.length + ', value ' + total(received) + ' ' + chain.nativeCurrency.symbol
        + '. Failed: ' + (txs.length - successful.length) + '. Totals exclude self-transfers, gas, internal calls and token transfers.'
      return { sources: [profile, ...txs.slice(0, 3).map(tx => ({
        title: tx.hash, source: chain.name, url: chain.blockExplorers.default.url + '/tx/' + tx.hash,
        publishedAt: date(tx.timeStamp), text: JSON.stringify({ hash: tx.hash, from: tx.from, to: tx.to,
          status: tx.isError === '0' ? 'success' : 'failed', nativeCurrency: chain.nativeCurrency.symbol,
          attachedValue: formatEther(BigInt(tx.value)), call: tx.functionName?.slice(0, 100) }),
      }))], findings: [] }
    } catch {
      return { sources: [profile], findings: ['The wallet transaction indexer could not return history on ' + chain.name
        + ' for ' + wallet + '. Do not treat an indexer error as an empty history.'] }
    }
  }))
  const findings = [...new Set(results.flatMap(result => result.findings))]
  if (wallets.length > 2) findings.push('Wallet research checks up to two addresses per turn. The remaining addresses were not checked.')
  return { sources: results.flatMap(result => result.sources), findings }
}
