import { getAddress, parseAbiItem, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'
import { registryActions } from '@/lib/contracts/registry'
import { chainReader, configuredIdentity, configuredRegistry } from './catalog-server'
import type { DelegationChange, DelegationPage } from './delegation-types'

const delegationEvent = parseAbiItem('event ReadDelegationChanged(bytes32 indexed reportId, address indexed holder, address indexed delegate, uint64 expiresAt)')
const windowSize = 1800n
const windowsPerPage = 4n

export async function delegationHistory(holder: Address, beforeBlock?: bigint): Promise<DelegationPage> {
  const address = configuredRegistry()
  if (!address) return { configured: false, changes: [], nextBeforeBlock: null }
  const rawStart = process.env.GLYPHIN_ARC_RESEARCH_START_BLOCK
  if (rawStart && !/^\d{1,18}$/.test(rawStart)) throw new Error('Invalid registry start block')
  const start = rawStart ? BigInt(rawStart) : 0n
  const [network, identity, tip] = await Promise.all([
    chainReader.getChainId(),
    chainReader.readContract({ address, abi: registryActions, functionName: 'agentID' }),
    chainReader.getBlockNumber(),
  ])
  if (network !== arcTestnet.id || getAddress(identity) !== configuredIdentity()) throw new Error('Unexpected research registry')
  const finalBlock = tip
  const to = beforeBlock !== undefined && beforeBlock <= finalBlock ? beforeBlock - 1n : finalBlock
  if (to < start) return { configured: true, changes: [], nextBeforeBlock: null }
  const from = to - windowSize * windowsPerPage + 1n > start ? to - windowSize * windowsPerPage + 1n : start
  const reads = []
  for (let fromBlock = from; fromBlock <= to; fromBlock += windowSize) {
    const toBlock = fromBlock + windowSize - 1n < to ? fromBlock + windowSize - 1n : to
    reads.push(chainReader.getLogs({ address, event: delegationEvent, args: { holder }, fromBlock, toBlock, strict: true }))
  }

  const events = (await Promise.all(reads)).flat().sort((a, b) => {
    return a.blockNumber === b.blockNumber ? b.logIndex - a.logIndex : a.blockNumber < b.blockNumber ? 1 : -1
  })
  const timestamps = new Map<bigint, Promise<string>>()
  const changes = await Promise.all(events.map(async (event): Promise<DelegationChange> => {
    const { blockNumber, transactionHash, logIndex, args } = event
    if (!timestamps.has(blockNumber)) timestamps.set(blockNumber, chainReader.getBlock({ blockNumber })
      .then(block => new Date(Number(block.timestamp) * 1000).toISOString()))
    return { report: args.reportId, delegate: args.delegate, expiresAt: String(args.expiresAt), transaction: transactionHash, logIndex,
      at: await timestamps.get(blockNumber)! }
  }))
  return { configured: true, changes, nextBeforeBlock: from > start ? String(from) : null }
}
