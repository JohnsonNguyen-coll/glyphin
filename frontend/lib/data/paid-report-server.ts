import { z } from 'zod'
import { encodeAbiParameters, getAddress, keccak256, parseAbiParameters, stringToHex, type Address, type Hex } from 'viem'
import { chainReader, configuredRegistry, productFetch, reports } from './catalog-server'
import { sourcesSchema, taskIdSchema } from './catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { builtInReportStoreConfigured, readReport, reportAccessActive, reportAccessExpired, reportPaymentStoreConfigured } from '../../../backend/research/report-store'

const content = z.object({ markdown: z.string().max(150000), sources: sourcesSchema, taskId: taskIdSchema,
  version: taskIdSchema.refine(value => BigInt(value) < 2n ** 64n) })

type ReportReadResult = { status: 'ready'; document: { markdown: string; sources: z.infer<typeof sourcesSchema> } }
  | { status: 'denied' | 'expired' | 'unavailable' }

export async function verifiedReport(id: Hex, reader: Address): Promise<ReportReadResult> {
  const registry = configuredRegistry()
  if (!registry) return { status: 'unavailable' }
  const meta = (await reports()).find(report => report.id === id)
  if (!meta?.anchor) return { status: 'unavailable' }
  const [creator, eligible] = await Promise.all([
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [id] }),
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'isAgent', args: [reader] }),
  ])
  if (!eligible || getAddress(creator) !== getAddress(meta.creator)) return { status: 'denied' }
  if (getAddress(creator) !== getAddress(reader)) {
    if (!reportPaymentStoreConfigured()) return { status: 'unavailable' }
    if (!await reportAccessActive(registry, id, reader)) return { status: await reportAccessExpired(registry, id, reader) ? 'expired' : 'denied' }
  }
  let document: z.infer<typeof content>
  if (builtInReportStoreConfigured()) {
    const local = await readReport(registry, id)
    if (!local) return { status: 'unavailable' }
    document = content.parse({ ...local, sources: local.sources.map(url => ({ source: new URL(url).hostname, url })) })
  } else {
    const upstream = await productFetch('reports/' + id + '/content?' + new URLSearchParams({ reader: getAddress(reader) }), {}, true)
    if (!upstream?.ok) return { status: 'unavailable' }
    document = content.parse(await upstream.json())
  }
  const { markdown, sources, taskId, version } = document
  const args = [BigInt(taskId), BigInt(version)] as const
  if (keccak256(encodeAbiParameters(parseAbiParameters('uint256, uint64'), args)) !== id) return { status: 'unavailable' }
  const digest = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'evidence', args })
  if (digest !== meta.anchor.digest || digest !== keccak256(stringToHex(markdown))) return { status: 'unavailable' }
  return { status: 'ready', document: { markdown, sources } }
}
