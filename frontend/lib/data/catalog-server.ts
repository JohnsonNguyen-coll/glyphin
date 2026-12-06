import { z } from 'zod'
import { createPublicClient, getAddress, http, zeroAddress, type Address } from 'viem'
import { bsc } from 'viem/chains'
import { AGENT_ID_REGISTRY, RPC } from './network'
import { analystSchema, nonzeroWallet, reportSchema, taskSchema, type AnalystProfile, type PublicTask } from './catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { builtInReportStoreConfigured, listReports, reportPaymentStoreConfigured } from '../../../backend/research/report-store'

export const chainReader = createPublicClient({ chain: bsc, transport: http(process.env.GLYPHIN_IDENTITY_RPC || RPC, { timeout: 6500, retryCount: 0 }) })
export function configuredRegistry() {
  const result = nonzeroWallet.safeParse(process.env.GLYPHIN_RESEARCH_REGISTRY)
  return result.success ? getAddress(result.data) : undefined
}

export async function productFetch(path: string, init?: RequestInit, protectedResource = false) {
  const base = process.env.GLYPHIN_PRODUCT_API_URL
  if (!base) return
  const root = new URL(base)
  if (root.username || root.password || root.search || root.hash || (root.protocol !== 'https:' && !(root.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(root.hostname)))) return
  root.pathname = root.pathname.replace(/\/?$/, '/')
  const endpoint = new URL(path.replace(/^\//, ''), root)
  if (endpoint.origin !== root.origin || !endpoint.pathname.startsWith(root.pathname)) return
  const headers = new Headers(init?.headers)
  const token = process.env.GLYPHIN_PRODUCT_API_TOKEN
  if (protectedResource && !token) return
  if (protectedResource) headers.set('Authorization', 'Bearer ' + token)
  return fetch(endpoint, { ...init, headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(9000) })
}

async function indexed<T>(path: string, schema: z.ZodType<T, z.ZodTypeDef, unknown>): Promise<T | undefined> {
  const response = await productFetch(path)
  if (!response || response.status === 404) return
  if (!response.ok) throw new Error('Indexer unavailable')
  return schema.parse(await response.json())
}

export async function publicTasks(): Promise<PublicTask[]> {
  const registry = configuredRegistry()
  if (!registry) return []
  const identity = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' })
  if (getAddress(identity) !== AGENT_ID_REGISTRY) throw new Error('Invalid registry')
  const fromIndex = await indexed('tasks', z.array(taskSchema).max(200))
  if (fromIndex) {
    const selected = fromIndex.filter(task => getAddress(task.contract) === registry)
    const chain = await Promise.all(selected.map(task => chainReader.readContract({ address: registry, abi: registryActions, functionName: 'tasks', args: [BigInt(task.id)] })))
    return selected.filter((task, idx) => chain[idx][3] && getAddress(chain[idx][0]) === getAddress(task.owner))
  }
  const last = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'taskCount' })
  const ids = Array.from({ length: Number(last < 24n ? last : 24n) }, (_, index) => last - BigInt(index))
  const tasks = await Promise.all(ids.map(id => chainReader.readContract({ address: registry, abi: registryActions, functionName: 'tasks', args: [id] })))
  return tasks.flatMap(([owner, , , isPublic, version], index) => isPublic && owner !== zeroAddress ? [{
    id: ids[index].toString(), contract: registry, owner, isPublic: true as const,
    versions: version <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(version) : undefined,
  }] : [])
}

export async function reports() {
  const registry = configuredRegistry()
  const checkoutReady = !!registry && reportPaymentStoreConfigured() && !!process.env.GLYPHIN_X402_FACILITATOR
    && !!process.env.GLYPHIN_X402_PERMIT2_SPENDER && !!process.env.GLYPHIN_USDC_TOKEN
  if (registry && builtInReportStoreConfigured()) {
    return (await listReports(registry)).map(value => reportSchema.parse({
      id: value.id, title: value.title, teaser: value.teaser, creator: value.creator, category: value.category,
      price: value.price, updated: value.updated, anchor: { digest: value.anchorDigest, transaction: value.anchorTransaction },
      accessWindow: true, accessDays: value.duration,
      checkout: checkoutReady,
    }))
  }
  const external = await indexed('reports', z.array(reportSchema).max(200)) ?? []
  return external.map(report => ({ ...report, checkout: !!(checkoutReady && report.checkout && report.accessDays) }))
}
const hypothesisResults = ['active', 'confirmed', 'refuted', 'inconclusive'] as const

async function recentHypotheses(registry: Address, address: Address, count: bigint): Promise<NonNullable<AnalystProfile['hypotheses']>> {
  return Promise.all(Array.from({ length: Number(count < 8n ? count : 8n) }, async (_, index) => {
    const taskId = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'analystHypotheses', args: [address, count - BigInt(index) - 1n] })
    const [claim, deadline, outcome] = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'hypotheses', args: [taskId] })
    return { taskId: taskId.toString(), claim, deadline: new Date(Number(deadline) * 1000).toISOString(), result: hypothesisResults[outcome] }
  }))
}

async function recordedAnalyst(registry: Address, address: Address, detailed = false): Promise<AnalystProfile | undefined> {
  const record = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'trackRecords', args: [address] })
    .catch(() => undefined)
  if (!record?.some(Boolean)) return
  const [pendingHypotheses, confirmed, refuted, inconclusive] = record.map(Number)
  const decided = confirmed + refuted
  const total = record.reduce((sum, value) => sum + value, 0n)
  return {
    address, pendingHypotheses, resolved: decided + inconclusive,
    accuracy: decided ? Math.round(confirmed * 10000 / decided) / 100 : undefined,
    outcomes: [{ result: 'confirmed', count: confirmed }, { result: 'refuted', count: refuted }, { result: 'inconclusive', count: inconclusive }],
    hypotheses: detailed ? await recentHypotheses(registry, address, total) : undefined,
  }
}

export async function analysts() {
  const fromIndex = await indexed('analysts', z.array(analystSchema).max(200))
  if (fromIndex) return fromIndex
  const registry = configuredRegistry()
  if (!registry) return []
  const official = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' })
  if (getAddress(official) !== AGENT_ID_REGISTRY) return []
  const last = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'researchAnalystCount' }).catch(() => 0n)
  const addresses = await Promise.all(Array.from({ length: Number(last < 24n ? last : 24n) }, (_, index) =>
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'researchAnalysts', args: [last - BigInt(index) - 1n] })))
  const profiles = await Promise.all(addresses.map(address => recordedAnalyst(registry, getAddress(address))))
  return profiles.filter((profile): profile is AnalystProfile => !!profile)
}
export async function analyst(address: Address) {
  const indexedValue = await indexed('analysts/' + address, analystSchema)
  if (indexedValue) return getAddress(indexedValue.address) === address ? indexedValue : null
  const abi = registryActions
  const registry = configuredRegistry()
  if (!registry) return null
  const official = await chainReader.readContract({ address: registry, abi, functionName: 'agentID' })
  if (getAddress(official) !== AGENT_ID_REGISTRY) return null
  const record = await recordedAnalyst(registry, address, true)
  if (record) return record
  const { parseAbi } = await import('viem')
  const balance = await chainReader.readContract({ address: AGENT_ID_REGISTRY, abi: parseAbi(['function balanceOf(address) view returns (uint256)']), functionName: 'balanceOf', args: [address] })
  return balance > 0n ? { address } : null
}
