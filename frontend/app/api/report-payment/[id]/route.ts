import { decodePaymentSignatureHeader, encodePaymentRequiredHeader } from '@x402/core/http'
import type { PaymentRequired } from '@x402/core/types'
import { getAddress, parseUnits, type Hex } from 'viem'
import { reportAccessActive, reportPaymentStoreConfigured } from '../../../../../backend/research/report-store'
import { chainReader, configuredRegistry, reports } from '@/lib/data/catalog-server'
import { hashSchema, nonzeroWallet } from '@/lib/data/catalog-schema'
import { registryActions } from '@/lib/contracts/registry'
import { matchesReportPaymentNonce, permit2Authorization, permit2Matches, permit2ReportMessage, reportPaymentMethod, reportTokenAbi } from '@/lib/data/report-payment'
import { settleReportPayment, settlementConfig } from '@/lib/data/report-settlement-server'
import { requestOrigin } from '@/lib/data/request-origin'

const cache = { 'Cache-Control': 'no-store' }

async function checkout(request: Request, id: string) {
  const parsed = hashSchema.safeParse(id)
  if (!parsed.success) return new Response(null, { status: 404, headers: cache })
  const registry = configuredRegistry()
  if (!registry) return new Response(null, { status: 503, headers: cache })
  const report = (await reports()).find(item => item.id === parsed.data)
  if (!report) return new Response(null, { status: 404, headers: cache })
  const seller = await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'sellers', args: [parsed.data] })
  if (getAddress(seller) !== getAddress(report.creator)) return new Response(null, { status: 409, headers: cache })

  const viewer = nonzeroWallet.safeParse(new URL(request.url).searchParams.get('buyer'))
  if (request.method === 'GET' && viewer.success && (getAddress(viewer.data) === getAddress(seller)
    || reportPaymentStoreConfigured() && await reportAccessActive(registry, parsed.data, viewer.data))) {
    return Response.json({ owned: true }, { headers: cache })
  }

  const asset = nonzeroWallet.safeParse(process.env.GLYPHIN_USDC_TOKEN)
  if (!report.checkout || !asset.success || !report.accessDays) return new Response(null, { status: 503, headers: cache })
  const configuration = await settlementConfig(registry)
  if (!configuration) return new Response(null, { status: 503, headers: cache })
  const decimals = await chainReader.readContract({ address: asset.data, abi: reportTokenAbi, functionName: 'decimals' })
  if (decimals !== 6 && decimals !== 18) return new Response(null, { status: 409, headers: cache })
  const amount = parseUnits(report.price, decimals)
  if (amount <= 0n) return new Response(null, { status: 409, headers: cache })
  const required: PaymentRequired = {
    x402Version: 2,
    resource: { url: requestOrigin(request) + '/api/report-payment/' + parsed.data, mimeType: 'application/json' },
    accepts: [{ scheme: 'exact', network: 'eip155:56', amount: amount.toString(), asset: getAddress(asset.data),
      payTo: seller, maxTimeoutSeconds: 600, extra: { assetTransferMethod: 'permit2', spenderAddress: configuration.spender } }],
  }
  if (request.method === 'GET') return Response.json({ price: report.price, decimals }, { status: 402,
    headers: { ...cache, 'Payment-Required': encodePaymentRequiredHeader(required) } })

  const proof = request.headers.get('payment-signature')
  if (!proof || proof.length > 12_000) return new Response(null, { status: 400, headers: cache })
  const payload = decodePaymentSignatureHeader(proof)
  const offer = required.accepts[0]
  const chosen = payload.accepted
  const method = reportPaymentMethod(chosen.extra)
  const permit = permit2Authorization.safeParse(payload.payload.permit2Authorization)
  const signature = payload.payload.signature
  if (payload.x402Version !== 2 || payload.resource?.url !== required.resource?.url || chosen.scheme !== offer.scheme || chosen.network !== offer.network
    || chosen.asset.toLowerCase() !== offer.asset.toLowerCase() || chosen.payTo.toLowerCase() !== seller.toLowerCase() || chosen.amount !== offer.amount
    || method?.kind !== 'permit2' || method.spender !== configuration.spender || !permit.success
    || !permit2Matches(permit.data, asset.data, seller, configuration.spender, offer.amount)
    || !matchesReportPaymentNonce(registry, parsed.data, BigInt(permit.data.nonce))
    || typeof signature !== 'string' || !/^0x[0-9a-f]{130}$/i.test(signature)) return new Response(null, { status: 400, headers: cache })

  const payer = getAddress(permit.data.from)
  const valid = await chainReader.verifyTypedData({ ...permit2ReportMessage(permit.data), address: payer, signature: signature as Hex })
  if (!valid || !await chainReader.readContract({ address: registry, abi: registryActions, functionName: 'isAgent', args: [payer] })) {
    return new Response(null, { status: 403, headers: cache })
  }
  return settleReportPayment(configuration, registry, { id: parsed.data, creator: seller, duration: report.accessDays }, offer, payload, permit.data)
}

type Context = { params: Promise<{ id: string }> }
async function handle(request: Request, { params }: Context) {
  try { return await checkout(request, (await params).id) } catch { return new Response(null, { status: 502, headers: cache }) }
}
export { handle as GET, handle as POST }
