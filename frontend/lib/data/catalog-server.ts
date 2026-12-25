import { z } from 'zod'
import { createPublicClient, getAddress, http, zeroAddress, type Address } from 'viem'
import { arcTestnet } from 'viem/chains'
import { arcIdentityAbi, RPC } from './network'
import { analystSchema, nonzeroWallet, reportSchema, taskSchema, type AnalystProfile, type PublicTask } from './catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { builtInReportStoreConfigured, listReports, reportPaymentStoreConfigured } from '../../../backend/research/report-store'

export const chainReader = createPublicClient({ chain: arcTestnet, transport: http(process.env.GLYPHIN_ARC_RPC || RPC, { timeout: 6500, retryCount: 0 }) })
const arcDeployment = {
  identity: '0xB6d435ee739AfCAc668A172990bebCA8c9474702',
  registry: '0x519d1a3B63619E8d207aB566B5328EEffDfa57cC',
  startBlock: 78870698n,
} as const

export function configuredStartBlock(registry: Address) {
  const value = process.env.GLYPHIN_ARC_RESEARCH_START_BLOCK?.trim()
  if (value && !/^\d{1,18}$/.test(value)) throw new Error('Invalid registry start block')
  return value ? BigInt(value) : registry === arcDeployment.registry ? arcDeployment.startBlock : 0n
}

export function configuredRegistry() {
  const result = nonzeroWallet.safeParse(process.env.GLYPHIN_ARC_RESEARCH_REGISTRY?.trim() || arcDeployment.registry)
  return result.success ? getAddress(result.data) : undefined
}

export function configuredIdentity() {
  const result = nonzeroWallet.safeParse(process.env.GLYPHIN_ARC_IDENTITY?.trim() || arcDeployment.identity)
  return result.success ? getAddress(result.data) : undefined
}

export async function productFetch(path: string, init?: RequestInit, protectedResource = false) {
  const base = process.env.GLYPHIN_ARC_PRODUCT_API_URL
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
  if (getAddress(identity) !== configuredIdentity()) throw new Error('Invalid registry')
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
  const checkoutReady = !!registry && reportPaymentStoreConfigured() && !!process.env.GLYPHIN_ARC_X402_FACILITATOR
    && !!process.env.GLYPHIN_ARC_X402_PERMIT2_SPENDER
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
export async function analysts(): Promise<AnalystProfile[]> {
  const fromIndex = await indexed('analysts', z.array(analystSchema).max(200))
  if (fromIndex) return fromIndex
  const [published, tasks] = await Promise.all([reports(), publicTasks()])
  const addresses = new Set([...published.map(report => getAddress(report.creator)), ...tasks.map(task => getAddress(task.owner))])
  return Array.from(addresses, address => ({ address }))
}

export async function analyst(address: Address) {
  const indexedValue = await indexed('analysts/' + address, analystSchema)
  if (indexedValue) return getAddress(indexedValue.address) === address ? indexedValue : null
  const abi = registryActions
  const registry = configuredRegistry()
  if (!registry) return null
  const official = await chainReader.readContract({ address: registry, abi, functionName: 'agentID' })
  if (getAddress(official) !== configuredIdentity()) return null
  const balance = await chainReader.readContract({ address: getAddress(official), abi: arcIdentityAbi, functionName: 'balanceOf', args: [address] })
  return balance > 0n ? { address } : null
}
