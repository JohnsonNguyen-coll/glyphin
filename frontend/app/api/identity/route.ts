import { createPublicClient, getAddress, http, isAddress, parseAbi } from 'viem'
import { bsc } from 'viem/chains'
import type { AgentIdentity } from '@/lib/data/types'
import { AGENT_ID_REGISTRY, RPC } from '@/lib/data/network'

const client = createPublicClient({ chain: bsc, transport: http(process.env.GLYPHIN_IDENTITY_RPC || RPC, { timeout: 6500, retryCount: 0 }) })
const abi = parseAbi(['function balanceOf(address owner) view returns (uint256)'])

export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get('address') ?? ''
  if (!isAddress(value)) return new Response(null, { status: 400 })
  const address = getAddress(value)
  try {
    if (await client.getChainId() !== bsc.id) return new Response(null, { status: 502 })
    const balance = await client.readContract({ address: AGENT_ID_REGISTRY, abi, functionName: 'balanceOf', args: [address] })
    if (balance === 0n) return Response.json({ status: 'not-held' } satisfies AgentIdentity)
    const url = new URL('https://nameapi.space.id/getName')
    url.search = new URLSearchParams({ chainid: String(bsc.id), address }).toString()
    const name = await fetch(url, { signal: AbortSignal.timeout(3500) }).then(async res => {
      if (!res.ok) return undefined
      const { name } = await res.json() as { name?: unknown }
      return typeof name === 'string' && /^[^<>\s.]{1,63}\.ai$/iu.test(name) ? name : undefined
    }).catch(() => undefined)
    return Response.json({ status: 'held', name } satisfies AgentIdentity)
  } catch { return new Response(null, { status: 502 }) }
}
