import { encodeAbiParameters, getAddress, keccak256, parseAbiItem, parseAbiParameters, parseEventLogs, stringToHex, type Address, type Hex } from 'viem'
import { z } from 'zod'
import { analyst, chainReader, configuredRegistry, productFetch } from '@/lib/data/catalog-server'
import { registryActions } from '@/lib/contracts/registry'
import { publicationSchema, publishMessage } from '@/lib/data/publication'
import { requestOrigin } from '@/lib/data/request-origin'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { builtInReportStoreConfigured, saveReport } from '../../../../backend/research/report-store'

async function anchorTransaction(registry: Address, taskId: bigint, version: bigint, digest: Hex, hash?: Hex) {
  const tip = await chainReader.getBlockNumber()
  if (tip < 2n) return
  if (hash) {
    const receipt = await chainReader.getTransactionReceipt({ hash })
    const event = parseEventLogs({ abi: registryActions, eventName: 'EvidenceAnchored', logs: receipt.logs }).some(log =>
      getAddress(log.address) === registry && log.args.taskId === taskId && log.args.version === version && log.args.digest === digest)
    return event && receipt.status === 'success' && receipt.blockNumber < tip ? hash : undefined
  }
  const events = await chainReader.getLogs({ address: registry, event: parseAbiItem('event EvidenceAnchored(uint256 indexed taskId, uint64 indexed version, bytes32 digest, address publisher)'),
    args: { taskId, version }, fromBlock: tip > 1500n ? tip - 1500n : 0n, toBlock: tip - 1n })
  return events.find(event => event.args.digest === digest)?.transactionHash ?? undefined
}

function threshold() {
  const raw = process.env.GLYPHIN_PUBLISHER_ACCURACY
  const external = !!process.env.GLYPHIN_PRODUCT_API_URL && !!process.env.GLYPHIN_PRODUCT_API_TOKEN
  if (!external && !builtInReportStoreConfigured()) return null
  return z.number().min(0).max(100).parse(Number(raw?.trim() || '0'))
}
export function GET() { try { return Response.json({ threshold: threshold() }) } catch { return new Response(null, { status: 503 }) } }
export async function POST(request: Request) {
  try {
    const minimum = threshold()
    const registry = configuredRegistry()
    if (minimum === null || !registry) return new Response(null, { status: 503 })
    const raw = await request.text()
    if (raw.length > 210_000) return new Response(null, { status: 413 })
    const { id, draft, address, expires, signature } = publicationSchema.parse(JSON.parse(raw))
    if (expires < Date.now() || expires > Date.now() + 190000) return new Response(null, { status: 403 })
    const owner = getAddress(address)
    if (!await chainReader.verifyMessage({ address: owner, signature: signature as `0x${string}`, message: publishMessage(requestOrigin(request), draft, id, owner, expires) })) return new Response(null, { status: 403 })
    const reportId = keccak256(encodeAbiParameters(parseAbiParameters('uint256, uint64'), [BigInt(draft.taskId), BigInt(draft.version)]))
    if (reportId !== id) return new Response(null, { status: 409 })
    const [seller, digest, eligible, identity, profile] = await Promise.all([
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [reportId] }),
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'evidence', args: [BigInt(draft.taskId), BigInt(draft.version)] }),
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'isAgent', args: [owner] }),
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'agentID' }),
      minimum > 0 ? analyst(owner) : undefined,
    ])
    if (getAddress(seller) !== owner || !eligible || getAddress(identity) !== AGENT_ID_REGISTRY || digest !== keccak256(stringToHex(draft.markdown))
      || minimum > 0 && (profile?.accuracy === undefined || profile.accuracy < minimum)) return new Response(null, { status: 403 })
    if (builtInReportStoreConfigured()) {
      const transaction = await anchorTransaction(registry, BigInt(draft.taskId), BigInt(draft.version), digest, draft.anchorTransaction)
      if (!transaction) return new Response(null, { status: 409 })
      const stored = await saveReport(registry, { ...draft, id: reportId, creator: owner, anchorDigest: digest,
        anchorTransaction: transaction, updated: new Date().toISOString() })
      return stored ? Response.json({ id: reportId }) : new Response(null, { status: 409 })
    }
    const result = await productFetch('reports/' + reportId, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, creator: owner, anchorDigest: digest }) }, true)
    return result?.ok ? Response.json({ id: reportId }) : new Response(null, { status: 502 })
  } catch (error) { return new Response(null, { status: error instanceof SyntaxError || error instanceof z.ZodError ? 400 : 503 }) }
}
