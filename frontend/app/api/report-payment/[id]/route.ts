import { decodePaymentRequiredHeader, decodePaymentResponseHeader, decodePaymentSignatureHeader, encodePaymentRequiredHeader } from '@x402/core/http'
import type { PaymentRequired } from '@x402/core/types'
import { getAddress, parseAbi, parseUnits, type Hex } from 'viem'
import { chainReader, configuredRegistry, productFetch, reports } from '@/lib/data/catalog-server'
import { hashSchema, nonzeroWallet } from '@/lib/data/catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { AGENT_ID_REGISTRY } from '@/lib/data/network'
import { permit2Authorization, permit2Matches, permit2ReportMessage, reportPaymentMethod, reportTokenAbi } from '@/lib/data/report-payment'
import { settleReportPayment, settlementConfig } from '@/lib/data/report-settlement-server'
import { requestOrigin } from '@/lib/data/request-origin'
import { builtInReportStoreConfigured, readReport, reportAccessActive } from '../../../../../backend/research/report-store'

async function relay(request: Request, id: string) {
  const parsed = hashSchema.safeParse(id)
  if (!parsed.success) return new Response(null, { status: 404 })
  const report = (await reports()).find(item => item.id === parsed.data)
  const asset = nonzeroWallet.safeParse(process.env.GLYPHIN_USDC_TOKEN)
  const registry = configuredRegistry()
  if (!report?.checkout || !asset.success || !registry) return new Response(null, { status: 503 })
  const seller = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [parsed.data] })
  if (getAddress(seller) !== getAddress(report.creator)) return new Response(null, { status: 409 })
  const decimals = await chainReader.readContract({ address: asset.data, abi: reportTokenAbi, functionName: 'decimals' })
  if (decimals !== 6 && decimals !== 18) return new Response(null, { status: 409 })
  const path = 'reports/' + parsed.data + '/checkout'
  const amount = parseUnits(report.price, decimals)
  const builtIn = builtInReportStoreConfigured()
  const local = builtIn ? readReport(registry, parsed.data) : undefined
  const viewer = nonzeroWallet.safeParse(new URL(request.url).searchParams.get('buyer'))
  if (local && request.method === 'GET' && viewer.success && (getAddress(viewer.data) === getAddress(local.creator)
    || reportAccessActive(registry, local.id, viewer.data))) return Response.json({ owned: true }, { headers: { 'Cache-Control': 'no-store' } })
  const configuration = local ? await settlementConfig(registry) : undefined
  let raw: PaymentRequired
  if (builtIn) {
    if (!local || !configuration) return new Response(null, { status: 503 })
    raw = { x402Version: 2, resource: { url: requestOrigin(request) + '/api/report-payment/' + local.id, mimeType: 'application/json' },
      accepts: [{ scheme: 'exact', network: 'eip155:56', amount: amount.toString(), asset: getAddress(asset.data),
        payTo: seller, maxTimeoutSeconds: 600,
        extra: { assetTransferMethod: 'permit2-exact', spenderAddress: configuration.spender } }] }
  } else {
    const quote = await productFetch(path)
    const header = quote?.headers.get('payment-required')
    if (quote?.status !== 402 || !header) return new Response(null, { status: 503 })
    raw = decodePaymentRequiredHeader(header)
  }
  if (raw.x402Version !== 2) return new Response(null, { status: 409 })
  const accepted = raw.accepts.filter(item => {
    const method = reportPaymentMethod(item.extra)
    const trustedSpender = nonzeroWallet.safeParse(process.env.GLYPHIN_X402_PERMIT2_SPENDER)
    return item.scheme === 'exact' && item.network === 'eip155:56'
      && item.asset.toLowerCase() === asset.data.toLowerCase() && item.payTo.toLowerCase() === seller.toLowerCase()
      && item.amount === amount.toString() && amount > 0n && Number.isInteger(item.maxTimeoutSeconds) && item.maxTimeoutSeconds > 0 && item.maxTimeoutSeconds <= 900
      && (method?.kind === 'eip3009' || method?.kind === 'permit2' && trustedSpender.success && method.spender === getAddress(trustedSpender.data))
  })
  if (accepted.length !== 1 || !raw.resource?.url) return new Response(null, { status: 409 })
  const required = { ...raw, accepts: accepted, extensions: undefined }
  const cache = { 'Cache-Control': 'no-store' }
  if (request.method === 'GET') return Response.json({ price: report.price, decimals }, { status: 402,
    headers: { ...cache, 'Payment-Required': encodePaymentRequiredHeader(required) } })
  const proof = request.headers.get('payment-signature')
  if (!proof || proof.length > 12_000) return new Response(null, { status: 400 })
  const payload = decodePaymentSignatureHeader(proof)
  const chosen = payload.accepted
  const offer = accepted[0]
  const method = reportPaymentMethod(offer.extra)!
  const selectedMethod = reportPaymentMethod(chosen.extra)
  const authorization = payload.payload.authorization as { from?: string; to?: string; value?: string } | undefined
  const permit = permit2Authorization.safeParse(payload.payload.permit2Authorization)
  const payer = nonzeroWallet.safeParse(method.kind === 'permit2' ? permit.data?.from : authorization?.from)
  if (payload.x402Version !== 2 || payload.resource?.url !== required.resource?.url || !payer.success || chosen.scheme !== offer.scheme || chosen.network !== offer.network
    || chosen.asset.toLowerCase() !== offer.asset.toLowerCase() || chosen.payTo.toLowerCase() !== seller.toLowerCase()
    || chosen.amount !== amount.toString() || selectedMethod?.kind !== method.kind) return new Response(null, { status: 400 })
  if (method.kind === 'permit2') {
    const signature = payload.payload.signature
    if (!permit.success || selectedMethod?.kind !== 'permit2' || selectedMethod.spender !== method.spender
      || !permit2Matches(permit.data, asset.data, seller, method.spender, offer.amount)
      || typeof signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(signature)
      || !await chainReader.verifyTypedData({ ...permit2ReportMessage(permit.data), address: payer.data, signature: signature as Hex })) {
      return new Response(null, { status: 400 })
    }
  } else if (authorization?.to?.toLowerCase() !== seller.toLowerCase() || authorization?.value !== amount.toString()) return new Response(null, { status: 400 })
  const idBalance = await chainReader.readContract({ address: AGENT_ID_REGISTRY, abi: parseAbi(['function balanceOf(address) view returns (uint256)']),
    functionName: 'balanceOf', args: [payer.data] })
  if (!idBalance) return new Response(null, { status: 403 })
  if (local && configuration && permit.success) return settleReportPayment(configuration, registry, local, offer, payload, permit.data)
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
