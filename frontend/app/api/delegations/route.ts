import { getAddress } from 'viem'
import { nonzeroWallet } from '@/lib/data/catalog-schema'
import { delegationHistory } from '@/lib/data/delegation-server'

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  const holder = nonzeroWallet.safeParse(query.get('holder'))
  const before = query.get('beforeBlock')
  if (!holder.success || (before !== null && !/^[1-9]\d{0,17}$/.test(before))) return new Response(null, { status: 400 })
  try {
    return Response.json(await delegationHistory(getAddress(holder.data), before ? BigInt(before) : undefined),
      { headers: { 'Cache-Control': 'no-store' } })
  } catch { return new Response(null, { status: 503 }) }
}
