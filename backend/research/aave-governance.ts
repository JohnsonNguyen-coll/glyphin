import { createPublicClient, http, parseAbi, parseEventLogs, zeroHash, type Address, type Hash } from 'viem'
import * as chains from 'viem/chains'
import { z } from 'zod'
import type { AgentEvidence, AgentSource } from './agent-source'

const cache = 'https://raw.githubusercontent.com/aave-dao/aave-governance-cache/main/cache/ui/mainnet/'
const proposalSource = 'https://github.com/aave-dao/aave-governance-cache/blob/main/cache/ui/mainnet/proposals/proposal_'
const core = '0x9AEE0B04504CeF83A65AC3f0e838D0593BCb2BC7'
const abi = parseAbi([
  'function getProposalState(uint256 proposalId) view returns (uint8)',
  'function getProposal(uint256 proposalId) view returns ((uint8 state, uint8 accessLevel, uint40 creationTime, uint24 votingDuration, uint40 votingActivationTime, uint40 queuingTime, uint40 cancelTimestamp, address creator, address votingPortal, bytes32 snapshotBlockHash, bytes32 ipfsHash, uint128 forVotes, uint128 againstVotes, uint256 cancellationFee, (uint256 chain, uint8 accessLevel, address payloadsController, uint40 payloadId)[] payloads))',
  'function getPayloadState(uint40 payloadId) view returns (uint8)',
  'event ProposalExecuted(uint256 indexed proposalId)',
  'event PayloadExecuted(uint40 payloadId)',
])
const networks = new Map([
  chains.mainnet, chains.bsc, chains.polygon, chains.avalanche, chains.optimism, chains.arbitrum, chains.base,
  chains.gnosis, chains.metis, chains.scroll, chains.zksync, chains.polygonZkEvm, chains.linea, chains.sonic, chains.xLayer,
].map(chain => [Number(chain.id), chain]))
const proposalList = z.object({ proposals: z.array(z.object({ id: z.number().int().nonnegative(), title: z.string().min(1).max(300) })) })
const eventList = z.record(z.object({ txInfo: z.object({
  hash: z.string().regex(/^0x[0-9a-f]{64}$/i).transform(hash => hash as Hash),
  chainId: z.number(),
}) }))
const proposalStates = ['Unknown', 'Created', 'Active', 'Queued', 'Executed', 'Failed', 'Cancelled', 'Expired']
const payloadStates = ['Unknown', 'Created', 'Queued', 'Executed', 'Cancelled', 'Expired']
const stopWords = new Set('aave the has have and was been executed execute execution enacted implemented proposal proposals governance what about status for did yet check with xuat thuc thi chua duoc nao xem khong trang thai cap nhat kiem tra cho hoi cua nay tren chinh da'.split(' '))

export function aaveProposalId(text: string) {
  return text.match(/(?:[?&]proposalId=|\/governance\/proposal\/|(?:proposal|đề xuất)(?:\s+aave)?\s*#?\s*|#)(\d{1,10})(?!\d)/iu)?.[1]
}

function keywords(text: string) {
  return new Set((text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter(word => word.length > 1 && !stopWords.has(word)))
}

export function matchAaveProposals(question: string, proposals: z.infer<typeof proposalList>['proposals']) {
  const query = [...keywords(question)]
  if (!query.length) return []
  const ranked = proposals.map(proposal => {
    const title = keywords(proposal.title)
    const overlap = query.filter(word => title.has(word)).length
    return { proposal, score: overlap >= Math.min(2, query.length) ? overlap / query.length : 0 }
  }).filter(item => item.score >= 0.5).sort((a, b) => b.score - a.score || b.proposal.id - a.proposal.id)
  return ranked.filter(item => item.score === ranked[0]?.score).slice(0, 3).map(item => item.proposal)
}

function client(chainId: number, signal: AbortSignal) {
  const chain = networks.get(chainId)
  if (!chain) throw new Error('Unsupported Aave payload chain')
  const rpc = process.env['GLYPHIN_RESEARCH_RPC_' + chainId] || (chainId === 56 ? process.env.GLYPHIN_IDENTITY_RPC : undefined)
  return createPublicClient({ chain, transport: http(rpc, { timeout: 5000, retryCount: 0, fetchOptions: { signal } }) })
}

type Reader = ReturnType<typeof client>
async function execution(reader: Reader, chainId: number, candidate: Hash | undefined, address: Address, id: bigint, kind: 'core' | 'payload') {
  if (!candidate || candidate === zeroHash) return
  try {
    const receipt = await reader.getTransactionReceipt({ hash: candidate })
    if (receipt.status !== 'success') return
    const logs = receipt.logs.filter(log => log.address.toLowerCase() === address.toLowerCase())
    const matched = kind === 'core'
      ? parseEventLogs({ abi, eventName: 'ProposalExecuted', logs }).some(log => log.args.proposalId === id)
      : parseEventLogs({ abi, eventName: 'PayloadExecuted', logs }).some(log => BigInt(log.args.payloadId) === id)
    const explorer = networks.get(chainId)?.blockExplorers?.default.url
    if (matched && explorer) return explorer + '/tx/' + candidate
  } catch { /* A cache entry alone does not verify execution. */ }
}

async function readCache(path: string, signal: AbortSignal) {
  const options: RequestInit & { next: { revalidate: number } } = { signal, redirect: 'error', next: { revalidate: 300 } }
  const result = await fetch(cache + path, options)
  if (!result.ok) throw new Error('Aave governance cache unavailable')
  return result.json()
}

export async function researchAave(question: string, headline: string, signal: AbortSignal): Promise<AgentEvidence> {
  const findings: string[] = []
  const sources: AgentSource[] = []
  const identified = aaveProposalId(question) ?? aaveProposalId(headline)
  const list = await readCache('list_view_proposals.json', signal)
    .then(data => proposalList.parse(data).proposals).catch(() => undefined)
  const matches = !identified && list ? matchAaveProposals(question, list) : []
  const candidates = !identified && matches.length === 0 && headline && list ? matchAaveProposals(headline, list) : matches
  const id = identified ?? (candidates.length === 1 ? String(candidates[0].id) : undefined)
  if (!id) {
    for (const item of candidates) sources.push({
      title: item.title, source: 'Aave Governance', url: proposalSource + item.id + '.json',
      text: 'Candidate proposal #' + item.id + '. The question did not identify a single proposal.',
    })
    findings.push('Ask for the Aave proposal ID, link or exact title before concluding its execution status.')
    return { sources, findings }
  }
  const canonicalId = String(BigInt(id))
  const title = list?.find(item => String(item.id) === canonicalId)?.title ?? 'Aave proposal #' + canonicalId
  const portal = list?.some(item => String(item.id) === canonicalId)
    ? proposalSource + canonicalId + '.json'
    : 'https://etherscan.io/address/' + core
  const eth = client(1, signal)
  const args = [BigInt(id)] as const
  try {
    const [state, proposal, events] = await Promise.all([
      eth.readContract({ address: core, abi, functionName: 'getProposalState', args }),
      eth.readContract({ address: core, abi, functionName: 'getProposal', args }),
      readCache('events/proposal_' + canonicalId + '_events.json', signal).then(data => eventList.parse(data)).catch(() => undefined),
    ])
    const tx = (key: string, chainId: number) => {
      const info = events?.[canonicalId + '_' + key]?.txInfo
      return info?.chainId === chainId ? info.hash : undefined
    }
    const coreTx = state === 4 ? await execution(eth, 1, tx('8', 1), core, args[0], 'core') : undefined
    sources.push({ title, source: 'Aave Governance', url: portal, verified: true,
      text: 'Governance Core (Ethereum) reads ' + (proposalStates[state] ?? 'Unknown') + ' for proposal #' + canonicalId
        + '. Target payload count: ' + proposal.payloads.length + '.'
        + (state === 4 && !coreTx ? ' The execution transaction receipt could not be verified.' : '') })
    if (coreTx) sources.push({ title: 'ProposalExecuted receipt', source: 'Ethereum', url: coreTx,
      verified: true, text: 'A successful Ethereum receipt emitted ProposalExecuted for proposal #' + canonicalId + '. This dispatched execution and is not proof of target-chain changes.' })
    const payloads = proposal.payloads.slice(0, 8)
    const checks = await Promise.all(payloads.map(async ({ chain, payloadId, payloadsController }) => {
      const chainId = Number(chain)
      const network = networks.get(chainId)
      const name = network?.name ?? 'Chain ' + chainId
      const label = name + ' payload #' + payloadId
      try {
        const reader = client(chainId, signal)
        const state = await reader.readContract({ address: payloadsController, abi, functionName: 'getPayloadState', args: [payloadId] })
        const receipt = state === 3 ? await execution(reader, chainId, tx('10_' + payloadId + '_' + chainId, chainId),
          payloadsController, BigInt(payloadId), 'payload') : undefined
        const text = label + ' contract state: ' + (payloadStates[state] ?? 'Unknown') + '.'
          + (receipt ? ' A successful receipt logs PayloadExecuted for this exact payload and controller.'
            : state === 3 ? ' The matching execution receipt could not be verified.' : '')
        const explorer = network?.blockExplorers?.default.url
        return { done: !!receipt, source: { title: label, source: name, url: receipt ?? (explorer ? explorer + '/address/' + payloadsController : portal),
          verified: true, text } }
      } catch { return { done: false, missing: label + ' could not be checked via its chain RPC.' } }
    }))
    for (const check of checks) {
      if (check.source) sources.push(check.source)
      if (check.missing) findings.push(check.missing)
    }
    findings.push('Confirmed execution receipts: ' + checks.filter(check => check.done).length + ' of ' + proposal.payloads.length
      + ' target payloads. Distinguish Governance Core execution from target payload execution.')
  } catch {
    sources.push({ title, source: 'Aave Governance', url: portal, text: 'Proposal lookup link.' })
    findings.push('Live Ethereum Governance Core verification was unavailable. Do not infer that the proposal executed.')
  }
  return { sources, findings }
}
