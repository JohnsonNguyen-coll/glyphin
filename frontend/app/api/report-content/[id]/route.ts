import { z } from 'zod'
import { getAddress } from 'viem'
import { chainReader, configuredRegistry, reports } from '@/lib/data/catalog-server'
import { hashSchema, walletSchema } from '@/lib/data/catalog-schema'
import { verifiedReport } from '@/lib/data/paid-report-server'
import { reportReadMessage } from '@/lib/data/report-access'
import { requestOrigin } from '@/lib/data/request-origin'
import { resumeReportEntitlement } from '@/lib/data/report-settlement-server'
import { pendingReportPaymentProof, reportPaymentStoreConfigured } from '../../../../../backend/research/report-store'

const payload = z.object({ address: walletSchema, expires: z.number().int(), signature: z.string().regex(/^0x[0-9a-f]+$/i).max(4096) })
const headers = { 'Cache-Control': 'private, no-store' }

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const key = hashSchema.safeParse(id)
    if (!key.success) return new Response(null, { status: 404, headers })
    const body = payload.safeParse(await request.json())
    if (!body.success || body.data.expires < Date.now() || body.data.expires > Date.now() + 190000) return new Response(null, { status: 403, headers })
    const { expires, signature } = body.data
    const address = getAddress(body.data.address)
    const registry = configuredRegistry()
    if (!registry) return new Response(null, { status: 503, headers })
    const verified = await chainReader.verifyMessage({ address, signature: signature as `0x${string}`, message: reportReadMessage(requestOrigin(request), key.data, address, expires) })
    if (!verified) return new Response(null, { status: 403, headers })
    let value = await verifiedReport(key.data, address)
    if ((value.status === 'denied' || value.status === 'expired') && reportPaymentStoreConfigured()) {
      const proof = await pendingReportPaymentProof(registry, key.data, address)
      if (proof) {
        const report = (await reports()).find(item => item.id === key.data)
        if (report?.accessDays) {
          await resumeReportEntitlement(registry, { id: report.id, creator: report.creator, duration: report.accessDays }, address, proof)
          value = await verifiedReport(key.data, address)
        }
      }
    }
    if (value.status === 'ready') return Response.json(value.document, { headers })
    const status = { denied: 403, expired: 410, unavailable: 503 }[value.status]
    return new Response(null, { status, headers })
  } catch { return new Response(null, { status: 502, headers }) }
}
