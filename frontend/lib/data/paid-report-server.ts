import { z } from 'zod'
import { encodeAbiParameters, getAddress, keccak256, parseAbiParameters, stringToHex, type Address, type Hex } from 'viem'
import { chainReader, configuredRegistry, productFetch, reports } from './catalog-server'
import { sourcesSchema, taskIdSchema } from './catalog-schema'
import { registryActions } from '@/lib/contracts/registry'

const content = z.object({ markdown: z.string().max(150000), sources: sourcesSchema, taskId: taskIdSchema,
  version: taskIdSchema.refine(value => BigInt(value) < 2n ** 64n) })

export async function verifiedReport(id: Hex, reader: Address) {
  const registry = configuredRegistry()
  if (!registry) return
  const meta = (await reports()).find(report => report.id === id)
  if (!meta?.anchor) return
  const upstream = await productFetch('reports/' + id + '/content?' + new URLSearchParams({ reader: getAddress(reader) }), {}, true)
  if (!upstream?.ok) return
  const { markdown, sources, taskId, version } = content.parse(await upstream.json())
  const args = [BigInt(taskId), BigInt(version)] as const
  if (keccak256(encodeAbiParameters(parseAbiParameters('uint256, uint64'), args)) !== id) return
  const [digest, creator] = await Promise.all([
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'evidence', args }),
    chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [id] }),
  ])
  if (digest !== meta.anchor.digest || digest !== keccak256(stringToHex(markdown)) || getAddress(creator) !== getAddress(meta.creator)) return
  return { markdown, sources }
}
