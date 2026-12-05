import { z } from 'zod'
import { createPublicClient, getAddress, http, isAddress, parseAbi } from 'viem'
import { bsc } from 'viem/chains'
import { AGENT_ID_REGISTRY, RPC } from './network'

const count = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable()
const metrics = z.object({ tasksCreated: count, activeAgentIds: count, anchoredReports: count, resolvedHypotheses: count })
const index = z.object({ metrics, tracking: z.record(count.unwrap()) })
export type ResearchMetrics = z.infer<typeof metrics>
const unavailable: ResearchMetrics = { tasksCreated: null, activeAgentIds: null, anchoredReports: null, resolvedHypotheses: null }
const empty = { metrics: unavailable, tracking: {} }
let cached: { until: number; result: Promise<z.infer<typeof index>> } | undefined

async function read() {
  const endpoint = process.env.GLYPHIN_FEED_INDEXER_URL
  if (endpoint) {
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(3500) })
      if (response.ok) return index.parse(await response.json())
    } catch { /* Fall back to the registry if configured. */ }
  }
  const registry = process.env.GLYPHIN_RESEARCH_REGISTRY
  if (!registry || !isAddress(registry)) return empty
  try {
    const reader = createPublicClient({ chain: bsc, transport: http(process.env.GLYPHIN_IDENTITY_RPC || RPC, { timeout: 3500, retryCount: 0 }) })
    const address = getAddress(registry)
    const abi = parseAbi(['function taskCount() view returns (uint256)', 'function agentID() view returns (address)', 'function resolvedHypothesisCount() view returns (uint256)'])
    const [chain, identity, tasks, resolved] = await Promise.all([
      reader.getChainId(), reader.readContract({ address, abi, functionName: 'agentID' }), reader.readContract({ address, abi, functionName: 'taskCount' }),
      reader.readContract({ address, abi, functionName: 'resolvedHypothesisCount' }).catch(() => undefined),
    ])
    if (chain !== bsc.id || identity !== AGENT_ID_REGISTRY || tasks > BigInt(Number.MAX_SAFE_INTEGER)) return empty
    return { metrics: { ...unavailable, tasksCreated: Number(tasks),
      resolvedHypotheses: resolved !== undefined && resolved <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(resolved) : null }, tracking: {} }
  } catch { return empty }
}

export function getResearchIndex() {
  if (!cached || cached.until <= Date.now()) cached = { until: Date.now() + 30_000, result: read() }
  return cached.result
}
