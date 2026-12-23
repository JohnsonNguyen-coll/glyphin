import { formatEther, getAddress } from 'viem'
import { z } from 'zod'
import { chainReader } from '@/lib/data/catalog-server'
import { marketSymbol, researchObservation } from '@/lib/data/research-observations'
import { walletSchema } from '@/lib/data/catalog-schema'

const ticker = z.object({
  symbol: marketSymbol,
  openTime: z.number().int().nonnegative(),
  closeTime: z.number().int().nonnegative(),
  lastPrice: z.string(),
  priceChangePercent: z.string(),
  highPrice: z.string(),
  lowPrice: z.string(),
  quoteVolume: z.string(),
})

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const kind = searchParams.get('kind')
  try {
    if (kind === 'spot') {
      const symbol = marketSymbol.safeParse(searchParams.get('value'))
      if (!symbol.success) return new Response(null, { status: 400 })
      const source = new URL('https://data-api.binance.vision/api/v3/ticker/24hr')
      source.searchParams.set('symbol', symbol.data)
      const response = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(7000), next: { revalidate: 30 } })
      if (response.status === 400) {
        const error = z.object({ code: z.number() }).safeParse(await response.json())
        if (error.success && error.data.code === -1121) return new Response(null, { status: 404 })
      }
      if (!response.ok) return new Response(null, { status: 502 })
      const data = ticker.parse(await response.json())
      if (data.symbol !== symbol.data || data.openTime > data.closeTime) return new Response(null, { status: 502 })
      return Response.json(researchObservation.parse({
        ...data, kind, source: source.href, checkedAt: new Date().toISOString(),
        openTime: new Date(data.openTime).toISOString(), closeTime: new Date(data.closeTime).toISOString(),
      }))
    }
    if (kind === 'wallet') {
      const parsed = walletSchema.safeParse(searchParams.get('value')?.trim())
      if (!parsed.success) return new Response(null, { status: 400 })
      const address = getAddress(parsed.data)
      const block = await chainReader.getBlockNumber()
      const [balance, nonce] = await Promise.all([
        chainReader.getBalance({ address, blockNumber: block }),
        chainReader.getTransactionCount({ address, blockNumber: block }),
      ])
      return Response.json(researchObservation.parse({
        kind, address, source: `https://explorer.testnet.arc.io/address/${address}`, checkedAt: new Date().toISOString(),
        block: String(block), balance: formatEther(balance), nonce,
      }))
    }
    return new Response(null, { status: 400 })
  } catch {
    return new Response(null, { status: 502 })
  }
}
