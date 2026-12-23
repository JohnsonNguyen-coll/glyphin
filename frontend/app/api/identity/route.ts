import { getAddress, isAddress } from 'viem'
import { arcTestnet } from 'viem/chains'
import type { AgentIdentity } from '@/lib/data/types'
import { arcIdentityAbi } from '@/lib/data/network'
import { chainReader, configuredIdentity } from '@/lib/data/catalog-server'

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get('address') ?? ''
  if (!isAddress(value)) return new Response(null, { status: 400 })
  const contract = configuredIdentity()
  if (!contract) return new Response(null, { status: 503 })
  try {
    if (await chainReader.getChainId() !== arcTestnet.id) return new Response(null, { status: 503 })
    const balance = await chainReader.readContract({ address: contract, abi: arcIdentityAbi, functionName: 'balanceOf', args: [getAddress(value)] })
    return Response.json({ status: balance > 0n ? 'held' : 'not-held', contract } satisfies AgentIdentity & { contract: typeof contract })
  } catch { return new Response(null, { status: 502 }) }
}
