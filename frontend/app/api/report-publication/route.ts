import { encodeAbiParameters, getAddress, keccak256, parseAbiParameters, stringToHex } from 'viem'
import { z } from 'zod'
import { analyst, chainReader, configuredRegistry, productFetch } from '@/lib/data/catalog-server'
import { registryActions } from '@/lib/contracts/registry'
import { publicationSchema, publishMessage } from '@/lib/data/publication'
import { requestOrigin } from '@/lib/data/request-origin'

function threshold() {
  const raw = process.env.GLYPHIN_PUBLISHER_ACCURACY
  return process.env.GLYPHIN_PRODUCT_API_URL && process.env.GLYPHIN_PRODUCT_API_TOKEN && raw ? z.number().min(0).max(100).parse(Number(raw)) : null
}
export function GET() { try { return Response.json({ threshold: threshold() }) } catch { return new Response(null, { status: 503 }) } }
export async function POST(request: Request) {
  try {
    const minimum = threshold()
    const registry = configuredRegistry()
    if (minimum === null || !registry) return new Response(null, { status: 503 })
    const { id, draft, address, expires, signature } = publicationSchema.parse(await request.json())
    if (expires < Date.now() || expires > Date.now() + 190000) return new Response(null, { status: 403 })
    const owner = getAddress(address)
    if (!await chainReader.verifyMessage({ address: owner, signature: signature as `0x${string}`, message: publishMessage(requestOrigin(request), draft, id, owner, expires) })) return new Response(null, { status: 403 })
    const reportId = keccak256(encodeAbiParameters(parseAbiParameters('uint256, uint64'), [BigInt(draft.taskId), BigInt(draft.version)]))
    if (reportId !== id) return new Response(null, { status: 409 })
    const [seller, digest, profile] = await Promise.all([
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [reportId] }),
      chainReader.readContract({ address: registry, abi: registryActions, functionName: 'evidence', args: [BigInt(draft.taskId), BigInt(draft.version)] }),
      analyst(owner),
    ])
    if (getAddress(seller) !== owner || digest !== keccak256(stringToHex(draft.markdown)) || profile?.accuracy === undefined || profile.accuracy < minimum) return new Response(null, { status: 403 })
    const result = await productFetch('reports/' + reportId, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...draft, creator: owner, anchorDigest: digest }) }, true)
    return result?.ok ? Response.json({ id: reportId }) : new Response(null, { status: 502 })
  } catch { return new Response(null, { status: 400 }) }
}
