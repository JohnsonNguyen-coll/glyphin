import { decodePaymentRequiredHeader, decodePaymentResponseHeader, decodePaymentSignatureHeader, encodePaymentRequiredHeader } from '@x402/core/http'
import { getAddress, parseAbi, parseUnits } from 'viem'
import { chainReader, configuredRegistry, productFetch, reports } from '@/lib/data/catalog-server'
import { hashSchema, nonzeroWallet } from '@/lib/data/catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'

async function relay(request: Request, id: string) {
  const parsed = hashSchema.safeParse(id)
  if (!parsed.success) return new Response(null, { status: 404 })
  const report = (await reports()).find(item => item.id === parsed.data)
  const asset = nonzeroWallet.safeParse(process.env.GLYPHIN_USDC_TOKEN)
  const registry = configuredRegistry()
  if (!report?.checkout || !asset.success || !registry) return new Response(null, { status: 503 })
  const seller = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [parsed.data] })
  if (getAddress(seller) !== getAddress(report.creator)) return new Response(null, { status: 409 })
  const decimals = await chainReader.readContract({ address: asset.data, abi: parseAbi(['function decimals() view returns (uint8)']), functionName: 'decimals' })
  if (decimals !== 6 && decimals !== 18) return new Response(null, { status: 409 })
  const path = 'reports/' + parsed.data + '/checkout'
  const quote = await productFetch(path)
  const header = quote?.headers.get('payment-required')
  if (quote?.status !== 402 || !header) return new Response(null, { status: 503 })
  const raw = decodePaymentRequiredHeader(header)
  if (raw.x402Version !== 2) return new Response(null, { status: 409 })
  const amount = parseUnits(report.price, decimals)
  const accepted = raw.accepts.filter(item => item.scheme === 'exact' && item.network === 'eip155:56'
    && item.asset.toLowerCase() === asset.data.toLowerCase() && item.payTo.toLowerCase() === seller.toLowerCase()
    && item.amount === amount.toString() && amount > 0n && item.maxTimeoutSeconds <= 900
    && (!item.extra?.assetTransferMethod || item.extra.assetTransferMethod === 'eip3009'))
  if (accepted.length !== 1) return new Response(null, { status: 409 })
  const required = { ...raw, accepts: accepted, extensions: undefined }
  const cache = { 'Cache-Control': 'no-store' }
  if (request.method === 'GET') return Response.json({ price: report.price, decimals }, { status: 402,
    headers: { ...cache, 'Payment-Required': encodePaymentRequiredHeader(required) } })
  const proof = request.headers.get('payment-signature')
  if (!proof || proof.length > 12_000) return new Response(null, { status: 400 })
  const payload = decodePaymentSignatureHeader(proof)
  const chosen = payload.accepted
  const offer = accepted[0]
  const authorization = payload.payload.authorization as { from?: string; to?: string; value?: string } | undefined
  const payer = nonzeroWallet.safeParse(authorization?.from)
  if (payload.x402Version !== 2 || payload.resource?.url !== required.resource?.url || !payer.success || chosen.scheme !== offer.scheme || chosen.network !== offer.network
    || chosen.asset.toLowerCase() !== offer.asset.toLowerCase() || chosen.payTo.toLowerCase() !== seller.toLowerCase()
    || chosen.amount !== amount.toString() || authorization?.to?.toLowerCase() !== seller.toLowerCase() || authorization?.value !== amount.toString()) return new Response(null, { status: 400 })
  const idBalance = await chainReader.readContract({ address: AGENT_ID_REGISTRY, abi: parseAbi(['function balanceOf(address) view returns (uint256)']),
    functionName: 'balanceOf', args: [payer.data] })
  if (!idBalance) return new Response(null, { status: 403 })
  const response = await productFetch(path, { method: 'POST', headers: { 'Payment-Signature': proof } })
  const result = response?.headers.get('Payment-Response')
  if (!response?.ok || !result) return new Response(null, { status: 502 })
  const settlement = decodePaymentResponseHeader(result)
  if (!settlement.success || settlement.network !== 'eip155:56' || settlement.payer?.toLowerCase() !== payer.data.toLowerCase()) return new Response(null, { status: 502 })
  return Response.json({ hash: hashSchema.parse(settlement.transaction) }, { headers: cache })
}
type Context = { params: Promise<{ id: string }> }
export async function GET(request: Request, { params }: Context) { try { return await relay(request, (await params).id) } catch { return new Response(null, { status: 502 }) } }
export async function POST(request: Request, { params }: Context) { try { return await relay(request, (await params).id) } catch { return new Response(null, { status: 502 }) } }
